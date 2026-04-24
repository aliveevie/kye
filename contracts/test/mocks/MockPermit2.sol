// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

import {IPermit2} from "../../src/interfaces/IPermit2.sol";
import {IERC20} from "../../src/interfaces/IERC20.sol";

/// @dev Test double for Permit2 AllowanceTransfer. Assumes the token has pre-approved
///      Permit2 for max (World App behaviour in production).
contract MockPermit2 is IPermit2 {
    struct Pack {
        uint160 amount;
        uint48 expiration;
        uint48 nonce;
    }

    mapping(address => mapping(address => mapping(address => Pack))) internal _allowance;

    function approve(address token, address spender, uint160 amount, uint48 expiration) external {
        Pack storage p = _allowance[msg.sender][token][spender];
        p.amount = amount;
        p.expiration = expiration;
    }

    function transferFrom(address from, address to, uint160 amount, address token) external {
        Pack storage p = _allowance[from][token][msg.sender];
        require(p.amount >= amount, "Permit2: insufficient allowance");
        require(p.expiration == 0 || block.timestamp <= p.expiration, "Permit2: allowance expired");
        unchecked {
            p.amount -= amount;
        }
        require(IERC20(token).transferFrom(from, to, amount), "Permit2: xfer fail");
    }

    function allowance(address user, address token, address spender)
        external
        view
        returns (uint160 amount, uint48 expiration, uint48 nonce)
    {
        Pack memory p = _allowance[user][token][spender];
        return (p.amount, p.expiration, p.nonce);
    }
}
