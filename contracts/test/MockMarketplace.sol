// SPDX-License-Identifier: MIT
pragma solidity 0.8.30;
import {ITransferValidator, ITokenTypeRegistry} from '../CreatorToken.sol';
import {ProofOfSilence} from '../ProofOfSilence.sol';

contract MockMarketplace is ITransferValidator, ITokenTypeRegistry {
    mapping(address => uint16) public tokenType;
    bytes32 private authorized;
    error NotAuthorized();
    function setTokenTypeOfCollection(address token, uint16 kind) external {
        require(msg.sender == token);
        tokenType[token] = kind;
    }
    function validateTransfer(
        address caller,
        address from,
        address to,
        uint tokenId
    ) external view {
        if (
            caller != from &&
            authorized != keccak256(abi.encode(msg.sender, caller, from, to, tokenId))
        ) revert NotAuthorized();
    }
    function buy(ProofOfSilence token, uint id, uint payment) external payable {
        address seller = token.ownerOf(id);
        (address receiver, uint required) = token.royaltyInfo(id, msg.value);
        if (payment == required && payment > 0) {
            (bool paid, ) = receiver.call{value: payment}('');
            require(paid);
            authorized = keccak256(abi.encode(token, address(this), seller, msg.sender, id));
        }
        token.safeTransferFrom(seller, msg.sender, id);
        delete authorized;
        (bool sent, ) = seller.call{value: msg.value - payment}('');
        require(sent);
    }
}

contract RejectingValidator is ITransferValidator {
    function validateTransfer(address, address, address, uint) external pure {
        revert('Blocked');
    }
}
