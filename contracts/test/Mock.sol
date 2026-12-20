// SPDX-License-Identifier: MIT
pragma solidity 0.8.30;
import {ProofOfSilence} from '../ProofOfSilence.sol';
import {IERC721Receiver} from '@openzeppelin/contracts/token/ERC721/IERC721Receiver.sol';

contract Mock {
    uint public n;
    uint public age;
    uint32 public limit;
    uint8 public decimals = 8;
    function setAge(uint value) external {
        age = value;
    }
    function setDecimals(uint8 value) external {
        decimals = value;
    }
    function latestRoundData() external view returns (uint80, int, int, uint, uint80) {
        return (1, 1500e8, 0, block.timestamp - age, 1);
    }
    function calculateRequestPriceNative(uint32 gasLimit, uint32) external pure returns (uint) {
        require(gasLimit == 300000);
        return 1000;
    }
    function estimateRequestPriceNative(
        uint32 gasLimit,
        uint32,
        uint
    ) external pure returns (uint) {
        require(gasLimit == 300000);
        return 1000;
    }
    function requestRandomWordsInNative(
        uint32 gasLimit,
        uint16,
        uint32,
        bytes calldata
    ) external payable returns (uint) {
        require(msg.value == 1000);
        limit = gasLimit;
        return ++n;
    }
    event GasUsed(uint gasUsed);
    function fulfill(ProofOfSilence nft, uint requestId, uint word) public {
        uint[] memory words = new uint[](1);
        words[0] = word;
        uint beforeGas = gasleft();
        nft.rawFulfillRandomWords{gas: limit}(requestId, words);
        emit GasUsed(beforeGas - gasleft());
    }
}

contract RejectingReceiver is IERC721Receiver {
    function onERC721Received(
        address,
        address,
        uint256,
        bytes calldata
    ) external pure returns (bytes4) {
        return IERC721Receiver.onERC721Received.selector;
    }
    function buy(ProofOfSilence nft, uint art) external payable {
        nft.mint{value: msg.value}(art);
    }
    function claim(ProofOfSilence nft, address payable recipient) external {
        nft.claimRefund(recipient);
    }
    function batch(ProofOfSilence nft, Mock oracle, uint count) external payable {
        for (uint i; i < count; ++i) {
            nft.mint{value: 1 ether + 1000}(1 ether);
            uint request = oracle.n();
            oracle.fulfill(nft, request, uint(keccak256(abi.encode(request))));
        }
    }
}
