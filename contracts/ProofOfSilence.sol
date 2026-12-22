// SPDX-License-Identifier: MIT
pragma solidity 0.8.30;
import '@openzeppelin/contracts/token/ERC721/ERC721.sol';
import {ICreatorToken, ITransferValidator, ITokenTypeRegistry} from './CreatorToken.sol';
import {Artwork} from './Artwork.sol';
import '@openzeppelin/contracts/token/common/ERC2981.sol';
import {ReentrancyGuardTransient} from '@openzeppelin/contracts/utils/ReentrancyGuardTransient.sol';
import {Ownable} from '@openzeppelin/contracts/access/Ownable.sol';
import {Ownable2Step} from '@openzeppelin/contracts/access/Ownable2Step.sol';
import {Distribution} from './Distribution.sol';

interface Wrapper {
    function calculateRequestPriceNative(uint32, uint32) external view returns (uint);
    function estimateRequestPriceNative(uint32, uint32, uint) external view returns (uint);
    function requestRandomWordsInNative(
        uint32,
        uint16,
        uint32,
        bytes calldata
    ) external payable returns (uint);
}
interface Feed {
    function decimals() external view returns (uint8);
    function latestRoundData() external view returns (uint80, int256, uint, uint, uint80);
}
contract ProofOfSilence is ERC721, ERC2981, ICreatorToken, Ownable2Step, ReentrancyGuardTransient {
    error InvalidAddress();
    error InvalidCommitment();
    error InvalidPage();
    error InvalidFeed();
    error StalePrice();
    error SaleClosed();
    error SaleMustBeClosed();
    error SoldOut();
    error RefreshQuote();
    error OfferTooLarge();
    error InvalidRequest();
    error InvalidFulfillment();
    error NothingToClaim();
    error TransferFailed();
    error NotHolder();
    error NotAssigned();
    error AlreadyInscribed();
    error EmptyBody();
    error InvalidProof();
    error InvalidSample();
    error OwnershipRequired();

    event TreasuryChanged(address indexed recipient);
    event RoyaltyReceiverChanged(address indexed recipient);
    event OraclesChanged(address indexed wrapper, address indexed feed);
    event ContractURIUpdated();
    event TreasuryDeferred(uint indexed id, uint amount);
    event TreasuryPaid(address indexed recipient, uint amount);

    uint32 public constant CALLBACK_GAS_LIMIT = 300000;
    uint96 public constant ROYALTY_BPS = 750;
    Wrapper public wrapper;
    Feed public feed;
    uint public unpaidTreasury;
    uint public supply;
    bytes32 public immutable root;
    event Inscribed(uint indexed id);
    // A retired wrapper can only fulfill requests that it originally accepted.
    mapping(address => mapping(uint => uint)) public requests;
    // One nonzero slot per mint, so the VRF callback only updates existing token state.
    struct Edition {
        uint80 cents;
        uint32 boost;
        uint16 slot;
    }
    mapping(uint => Edition) private editions;
    function offers(uint id) public view returns (uint) {
        return editions[id].cents;
    }
    function assigned(uint id) public view returns (uint) {
        return editions[id].slot;
    }
    function boost(uint id) public view returns (uint) {
        return editions[id].boost;
    }
    mapping(uint => string) private bodies;
    function inventory() external view returns (uint16[10] memory) {
        return remaining;
    }
    function page(uint start, uint end) external view returns (uint[] memory rows) {
        if (start == 0 || end < start || end > supply + 1 || end - start > 100)
            revert InvalidPage();
        rows = new uint[](end - start);
        for (uint j = start; j < end; j++)
            rows[j - start] =
                (published(j) ? uint(1) << 255 : 0) |
                uint(uint160(ownerOf(j))) |
                (assigned(j) << 160) |
                (offers(j) << 176);
    }
    uint16[10] private remaining = Distribution.sizes();
    mapping(uint => uint16) private swaps;

    event MetadataUpdate(uint256 _tokenId);
    event Requested(uint indexed id, uint indexed requestId, uint art, uint fee);
    event Assigned(uint indexed id, uint slot);
    event Refunded(uint indexed id, uint amount);
    address payable public treasury;
    bool public saleOpen;
    event SaleChanged(bool open);
    constructor(
        address payable recipient,
        bytes32 commitment,
        address vrf,
        address usdFeed
    ) ERC721('Proof of Silence', 'POS') Ownable(msg.sender) {
        if (commitment == bytes32(0)) revert InvalidCommitment();
        root = commitment;
        _setTreasury(recipient);
        _setReceiver(recipient);
        _setOracles(vrf, usdFeed);
    }

    function creator() external view returns (address) {
        return owner();
    }
    function renounceOwnership() public pure override {
        revert OwnershipRequired();
    }
    function setSale(bool open) external onlyOwner {
        saleOpen = open;
        emit SaleChanged(open);
    }

    address private transferValidator;

    function getTransferValidator() external view returns (address) {
        return transferValidator;
    }

    function getTransferValidationFunction() external pure returns (bytes4, bool) {
        return (ITransferValidator.validateTransfer.selector, true);
    }

    function setTransferValidator(address validator) external onlyOwner {
        if (validator != address(0) && (validator.code.length == 0 || validator == address(this)))
            revert InvalidAddress();
        emit TransferValidatorUpdated(transferValidator, validator);
        transferValidator = validator;
        if (validator != address(0)) {
            // Limit Break registries accept token type registration. Older registries omit this method.
            try
                ITokenTypeRegistry(validator).setTokenTypeOfCollection(address(this), 721)
            {} catch {}
        }
    }

    function _update(address to, uint id, address auth) internal override returns (address) {
        address from = _ownerOf(id);
        address validator = transferValidator;
        if (from != address(0) && to != address(0) && validator != address(0)) {
            ITransferValidator(validator).validateTransfer(_msgSender(), from, to, id);
        }
        return super._update(to, id, auth);
    }

    function setTreasury(address payable recipient) external onlyOwner {
        _setTreasury(recipient);
    }

    function _setTreasury(address payable recipient) private {
        if (recipient == address(0) || recipient == address(this)) revert InvalidAddress();
        treasury = recipient;
        emit TreasuryChanged(recipient);
    }

    function setRoyaltyReceiver(address recipient) external onlyOwner {
        _setReceiver(recipient);
    }
    function _setReceiver(address recipient) private {
        if (recipient == address(0) || recipient == address(this)) revert InvalidAddress();
        _setDefaultRoyalty(recipient, ROYALTY_BPS);
        emit RoyaltyReceiverChanged(recipient);
        emit ContractURIUpdated();
    }

    function setOracles(address vrf, address usdFeed) external onlyOwner {
        if (saleOpen) revert SaleMustBeClosed();
        _setOracles(vrf, usdFeed);
    }
    function _setOracles(address vrf, address usdFeed) private {
        if (vrf.code.length == 0 || usdFeed.code.length == 0) revert InvalidAddress();
        if (Feed(usdFeed).decimals() != 8) revert InvalidFeed();
        wrapper = Wrapper(vrf);
        feed = Feed(usdFeed);
        emit OraclesChanged(vrf, usdFeed);
    }

    function withdrawTreasury() external nonReentrant {
        uint amount = unpaidTreasury;
        if (amount == 0) revert NothingToClaim();
        unpaidTreasury = 0;
        address payable recipient = treasury;
        (bool ok, ) = recipient.call{value: amount}('');
        if (!ok) revert TransferFailed();
        emit TreasuryPaid(recipient, amount);
    }

    function contractURI() external view returns (string memory) {
        (address recipient, ) = royaltyInfo(0, 10000);
        return Artwork.collection(recipient, ROYALTY_BPS);
    }

    function supportsInterface(bytes4 i) public view override(ERC721, ERC2981) returns (bool) {
        return
            i == type(ICreatorToken).interfaceId ||
            i == 0xa07d229a ||
            i == 0x49064906 ||
            super.supportsInterface(i);
    }
    function price() public view returns (uint) {
        (, int p, , uint t, ) = feed.latestRoundData();
        if (
            p <= 0 ||
            t == 0 ||
            t > block.timestamp ||
            block.timestamp - t >= (block.chainid == 1 ? 2 hours : 26 hours)
        ) revert StalePrice();
        return uint(p);
    }
    function quote(uint gasPrice) external view returns (uint, uint) {
        return (price(), wrapper.estimateRequestPriceNative(CALLBACK_GAS_LIMIT, 1, gasPrice));
    }
    function bonus(uint usd) public pure returns (uint) {
        if (usd >= 100e18) return 2e6;
        uint bits;
        while (usd >= 2e18) {
            usd /= 2;
            bits += 1 << 20;
        }
        for (uint i = 20; i > 0;) {
            --i;
            usd = (usd * usd) / 1e18;
            if (usd >= 2e18) {
                usd /= 2;
                bits += 1 << i;
            }
        }
        return (bits * 301030) >> 20;
    }
    function mint(uint art) external payable nonReentrant {
        if (!saleOpen) revert SaleClosed();
        if (supply >= Distribution.SUPPLY) revert SoldOut();
        uint rate = price();
        if (art > type(uint).max / rate) revert OfferTooLarge();
        uint usd = (art * rate) / 1e8;
        if (usd / 1e16 >= 1 << 79) revert OfferTooLarge();
        Wrapper oracle = wrapper;
        uint fee = oracle.calculateRequestPriceNative(CALLBACK_GAS_LIMIT, 1);
        if (usd < 1e18 || msg.value < art || msg.value - art < fee) revert RefreshQuote();
        uint id = ++supply;
        editions[id] = Edition(uint80(usd / 1e16), uint32(bonus(usd)), 0);
        bytes memory extra = abi.encodeWithSelector(bytes4(keccak256('VRF ExtraArgsV1')), true);
        uint pending = oracle.requestRandomWordsInNative{value: fee}(
            CALLBACK_GAS_LIMIT,
            block.chainid == 1 ? 12 : 3,
            1,
            extra
        );
        if (pending == 0 || requests[address(oracle)][pending] != 0) revert InvalidRequest();
        requests[address(oracle)][pending] = id;
        emit Requested(id, pending, art, fee);
        _safeMint(msg.sender, id);
        (bool sent, ) = treasury.call{value: art, gas: 50000}('');
        if (!sent) {
            unpaidTreasury += art;
            emit TreasuryDeferred(id, art);
        }
        uint excess = msg.value - art - fee;
        if (excess != 0) {
            refundCredit[msg.sender] += excess;
            emit RefundDeferred(id, msg.sender, excess);
        }
    }
    function rawFulfillRandomWords(uint requestId, uint256[] calldata words) external {
        uint id = requests[msg.sender][requestId];
        if (id == 0 || words.length != 1) revert InvalidFulfillment();
        delete requests[msg.sender][requestId];
        assign(id, words[0]);
    }
    function distribution(uint b) private view returns (uint[10] memory weights, uint total) {
        uint16[10] memory caps = [uint16(70), 70, 70, 120, 170, 400, 500, 900, 216, 270];
        for (uint i; i < caps.length; ++i) {
            uint cap = caps[i];
            uint weight = cap < 100 ? 1e6 - ((100 - cap) * b) / 200 : 1e6 + ((cap - 100) * b) / 200;
            weights[i] = remaining[i] * weight;
            total += weights[i];
        }
    }
    function drawWeights(uint usd) external view returns (uint[10] memory weights, uint total) {
        return distribution(bonus(usd));
    }
    function assign(uint id, uint word) private {
        uint b = boost(id);

        uint16[10] memory sizes = Distribution.sizes();
        (uint[10] memory weights, uint total) = distribution(b);
        uint draw = word % total;
        uint16 start = 1;
        for (uint i; i < sizes.length; i++) {
            if (draw >= weights[i]) {
                draw -= weights[i];
                start += sizes[i];
                continue;
            }
            uint16 pos = start + uint16((draw * remaining[i]) / weights[i]);
            uint16 last = start + (--remaining[i]);
            uint16 slot = swaps[pos] == 0 ? pos : swaps[pos];
            if (pos != last) swaps[pos] = swaps[last] == 0 ? last : swaps[last];
            editions[id].slot = slot;
            emit MetadataUpdate(id);
            emit Assigned(id, slot);
            return;
        }
        assert(false);
    }
    function published(uint id) public view returns (bool) {
        return bytes(bodies[id]).length != 0;
    }
    mapping(address => uint) public refundCredit;
    event RefundDeferred(uint indexed id, address indexed payer, uint amount);
    event RefundClaimed(address indexed payer, address indexed recipient, uint amount);

    function claimRefund(address payable recipient) external nonReentrant {
        uint amount = refundCredit[msg.sender];
        if (amount == 0) revert NothingToClaim();
        if (recipient == address(0)) revert InvalidAddress();
        delete refundCredit[msg.sender];
        (bool sent, ) = recipient.call{value: amount}('');
        if (!sent) revert TransferFailed();
        emit RefundClaimed(msg.sender, recipient, amount);
    }
    function inscribe(
        uint id,
        string calldata body,
        bytes32 salt,
        bytes32[10] calldata proof
    ) external nonReentrant {
        uint s = assigned(id);
        if (msg.sender != ownerOf(id)) revert NotHolder();
        if (s == 0) revert NotAssigned();
        if (published(id)) revert AlreadyInscribed();
        if (bytes(body).length == 0) revert EmptyBody();
        bytes32 h = sha256(abi.encodePacked(uint16(s), salt, body));
        uint idx = s - 1;
        for (uint i; i < 10; i++) {
            h =
                (idx & 1) == 0
                    ? sha256(abi.encodePacked(h, proof[i]))
                    : sha256(abi.encodePacked(proof[i], h));
            idx >>= 1;
        }
        if (h != root) revert InvalidProof();
        bodies[id] = body;
        emit Inscribed(id);
        uint credit = refundCredit[msg.sender];
        if (credit != 0) {
            delete refundCredit[msg.sender];
            refund(id, payable(msg.sender), credit);
        }
        emit MetadataUpdate(id);
    }
    function refund(uint id, address payable payer, uint amount) private {
        (bool ok, ) = payer.call{value: amount, gas: 20000}('');
        if (ok) emit Refunded(id, amount);
        else {
            refundCredit[payer] += amount;
            emit RefundDeferred(id, payer, amount);
        }
    }
    function sampleAt(uint index) external pure returns (int16) {
        if (index >= 1323000) revert InvalidSample();
        return 0;
    }
    function tokenURI(uint id) public view override returns (string memory) {
        _requireOwned(id);
        return Artwork.render(id, bodies[id], assigned(id));
    }
}
