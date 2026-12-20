// SPDX-License-Identifier: MIT
pragma solidity 0.8.30;
import '@openzeppelin/contracts/token/ERC721/ERC721.sol';
import {Artwork} from './Artwork.sol';
import '@openzeppelin/contracts/token/common/ERC2981.sol';
import '@openzeppelin/contracts/utils/ReentrancyGuard.sol';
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
    function latestRoundData() external view returns (uint80, int256, uint, uint, uint80);
}
contract ProofOfSilence is ERC721, ERC2981, ReentrancyGuard {
    Wrapper public wrapper;
    Feed public feed;
    function configure() private {
        if (block.chainid == 11155111) {
            wrapper = Wrapper(0x195f15F2d49d693cE265b4fB0fdDbE15b1850Cc1);
            feed = Feed(0x694AA1769357215DE4FAC081bf1f309aDC325306);
        } else {
            require(block.chainid == 1);
            wrapper = Wrapper(0x02aae1A04f9828517b3007f83f6181900CaD910c);
            feed = Feed(0x5f4eC3Df9cbd43714FE2740f5E3616155c5b8419);
        }
    }
    uint32 constant limit = 1300000;
    address public creator;
    uint public supply;
    bytes32 public immutable root;
    event Inscribed(uint indexed id);
    uint public processed;
    mapping(uint => uint) public requests;
    mapping(uint => uint) public offers;
    mapping(uint => uint) private random;
    mapping(uint => bool) public ready;
    mapping(uint => string) private bodies;
    function inventory() external view returns (uint16[9] memory) {
        return remaining;
    }
    function page(uint start, uint end) external view returns (uint[] memory rows) {
        require(start > 0 && end <= supply + 1 && end - start <= 100);
        rows = new uint[](end - start);
        for (uint j = start; j < end; j++)
            rows[j - start] =
                (published(j) ? uint(1) << 255 : 0) |
                uint(uint160(ownerOf(j))) |
                (assigned[j] << 160) |
                (offers[j] << 176);
    }
    uint16[9] private remaining = [uint16(250), 250, 200, 150, 80, 10, 9, 1, 50];
    mapping(uint => uint16) private swaps;
    mapping(uint => uint) public boost;
    mapping(uint => uint) public assigned;
    event MetadataUpdate(uint256 _tokenId);
    event Requested(uint indexed id, uint indexed requestId, uint art, uint fee);
    event Assigned(uint indexed id, uint slot);
    event Refunded(uint indexed id, uint amount);
    address payable public treasury;
    bool public saleOpen;
    event SaleChanged(bool open);
    function setSale(bool open) external {
        require(msg.sender == creator);
        saleOpen = open;
        emit SaleChanged(open);
    }
    constructor(address payable recipient, bytes32 commitment) ERC721('Proof of Silence', 'POS') {
        require(commitment != bytes32(0));
        root = commitment;
        configure();
        require(recipient != address(0) && recipient != msg.sender);
        treasury = recipient;
        _setDefaultRoyalty(recipient, 750);
        creator = msg.sender;
    }
    function supportsInterface(bytes4 i) public view override(ERC721, ERC2981) returns (bool) {
        return i == 0x49064906 || super.supportsInterface(i);
    }
    function price() public view returns (uint) {
        (, int p, , uint t, ) = feed.latestRoundData();
        require(
            p > 0 &&
                t <= block.timestamp &&
                block.timestamp - t < (block.chainid == 1 ? 2 hours : 26 hours),
            'Feed stale'
        );
        return uint(p);
    }
    function quote(uint gasPrice) external view returns (uint, uint) {
        return (price(), wrapper.estimateRequestPriceNative(limit, 1, gasPrice));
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
        require(saleOpen, 'Sale closed');
        require(supply < 1000);
        uint usd = (art * price()) / 1e8;
        uint fee = wrapper.calculateRequestPriceNative(limit, 1);
        require(usd >= 1e18 && msg.value >= art + fee, 'Refresh quote');
        uint id = ++supply;
        boost[id] = bonus(usd);
        bytes memory extra = abi.encodeWithSelector(bytes4(keccak256('VRF ExtraArgsV1')), true);
        offers[id] = usd / 1e16;
        uint pending = wrapper.requestRandomWordsInNative{value: fee}(
            limit,
            block.chainid == 1 ? 12 : 3,
            1,
            extra
        );
        require(pending != 0);
        requests[pending] = id;
        emit Requested(id, pending, art, fee);
        _safeMint(msg.sender, id);
        (bool sent, ) = treasury.call{value: art}('');
        require(sent);
        uint excess = msg.value - art - fee;
        if (excess != 0) {
            refund(id, payable(msg.sender), excess);
        }
    }
    function rawFulfillRandomWords(uint requestId, uint256[] calldata words) external {
        uint id = requests[requestId];
        require(msg.sender == address(wrapper) && id != 0);
        delete requests[requestId];
        random[id] = words[0];
        ready[id] = true;
        settle();
    }
    function settle() public {
        for (uint i; i < 2 && ready[processed + 1]; i++) {
            uint id = ++processed;
            assign(id, random[id]);
            delete random[id];
            delete ready[id];
        }
    }
    function assign(uint id, uint word) private {
        uint b = boost[id];

        uint16[9] memory sizes = [uint16(250), 250, 200, 150, 80, 10, 9, 1, 50];
        uint[9] memory weights;
        uint total;
        for (uint i; i < 9; i++) {
            weights[i] =
                remaining[i] *
                (1e6 +
                    (
                        i == 5
                            ? (3 * b) / 2
                            : i == 6
                                ? 2 * b
                                : i == 7
                                    ? 4 * b
                                    : 0
                    ));
            total += weights[i];
        }
        uint draw = word % total;
        uint16 start = 1;
        for (uint i; i < 9; i++) {
            if (draw >= weights[i]) {
                draw -= weights[i];
                start += sizes[i];
                continue;
            }
            uint16 pos = start + uint16((draw * remaining[i]) / weights[i]);
            uint16 last = start + (--remaining[i]);
            uint16 slot = swaps[pos] == 0 ? pos : swaps[pos];
            if (pos != last) swaps[pos] = swaps[last] == 0 ? last : swaps[last];
            assigned[id] = slot;
            emit MetadataUpdate(id);
            emit Assigned(id, slot);
            return;
        }
        revert();
    }
    function published(uint id) public view returns (bool) {
        return bytes(bodies[id]).length != 0;
    }
    mapping(address => uint) public refundCredit;
    event RefundDeferred(uint indexed id, address indexed payer, uint amount);
    event RefundClaimed(address indexed payer, address indexed recipient, uint amount);

    function claimRefund(address payable recipient) external nonReentrant {
        uint amount = refundCredit[msg.sender];
        require(amount != 0 && recipient != address(0));
        delete refundCredit[msg.sender];
        (bool sent, ) = recipient.call{value: amount}('');
        require(sent);
        emit RefundClaimed(msg.sender, recipient, amount);
    }
    function inscribe(
        uint id,
        string calldata body,
        bytes32 salt,
        bytes32[10] calldata proof
    ) external nonReentrant {
        uint s = assigned[id];
        require(msg.sender == ownerOf(id));
        require(s > 0 && !published(id));
        bytes32 h = sha256(abi.encodePacked(uint16(s), salt, body));
        uint idx = s - 1;
        for (uint i; i < 10; i++) {
            h =
                (idx & 1) == 0
                    ? sha256(abi.encodePacked(h, proof[i]))
                    : sha256(abi.encodePacked(proof[i], h));
            idx >>= 1;
        }
        require(h == root);
        bodies[id] = body;
        emit Inscribed(id);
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
        require(index < 1323000);
        return 0;
    }
    function tokenURI(uint id) public view override returns (string memory) {
        _requireOwned(id);
        return Artwork.render(id, bodies[id], assigned[id] == 950);
    }
}
