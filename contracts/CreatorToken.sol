// SPDX-License-Identifier: MIT
pragma solidity 0.8.30;

interface ICreatorToken {
    event TransferValidatorUpdated(address oldValidator, address newValidator);
    function getTransferValidator() external view returns (address);
    function setTransferValidator(address validator) external;
    function getTransferValidationFunction() external view returns (bytes4, bool);
}

interface ITransferValidator {
    function validateTransfer(
        address caller,
        address from,
        address to,
        uint256 tokenId
    ) external view;
}

interface ITokenTypeRegistry {
    function setTokenTypeOfCollection(address collection, uint16 tokenType) external;
}
