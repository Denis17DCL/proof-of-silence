// SPDX-License-Identifier: MIT
pragma solidity 0.8.30;
contract Mock {
    uint n;
    function latestRoundData() external view returns (uint80, int, int, uint, uint80) {
        return (1, 1500e8, 0, block.timestamp, 1);
    }
    function calculateRequestPriceNative(uint32, uint32) external pure returns (uint) {
        return 1000;
    }
    function estimateRequestPriceNative(uint32, uint32, uint) external pure returns (uint) {
        return 1000;
    }
    function requestRandomWordsInNative(
        uint32,
        uint16,
        uint32,
        bytes calldata
    ) external payable returns (uint) {
        require(msg.value == 1000);
        return ++n;
    }
}
