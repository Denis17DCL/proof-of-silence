// SPDX-License-Identifier: MIT
pragma solidity 0.8.30;

library Distribution {
    uint16 internal constant SUPPLY = 1000;
    uint internal constant ABSOLUTE = 7;

    function sizes() internal pure returns (uint16[9] memory) {
        return [uint16(250), 250, 200, 150, 80, 10, 9, 1, 50];
    }

    function category(uint slot) internal pure returns (uint) {
        uint16[9] memory counts = sizes();
        for (uint i; i < counts.length; ++i) {
            if (slot <= counts[i]) return i;
            slot -= counts[i];
        }
        assert(false);
        return 0;
    }
}
