// SPDX-License-Identifier: MIT
pragma solidity 0.8.30;
import "@openzeppelin/contracts/token/ERC721/ERC721.sol";
import "@openzeppelin/contracts/utils/Base64.sol";
import "@openzeppelin/contracts/utils/Strings.sol";

contract Silence is ERC721 {
    using Strings for uint256;
    address public creator;
    uint256 public supply;
    mapping(uint256 => bool) public revealed;
    event MetadataUpdate(uint256 _tokenId);

    constructor() ERC721("Proof of Silence - Study", "POS30") {
        require(block.chainid == 11155111, "Sepolia only");
        creator = msg.sender;
        mint();
    }
    function mint() public {
        require(msg.sender == creator && supply < 3, "Mint closed");
        _safeMint(msg.sender, ++supply);
    }
    function reveal(uint256 id) external {
        require(ownerOf(id) == msg.sender && !revealed[id], "Unavailable");
        revealed[id] = true;
        emit MetadataUpdate(id);
    }
    function supportsInterface(bytes4 id) public view override returns (bool) {
        return id == 0x49064906 || super.supportsInterface(id);
    }
    function sample(uint256 frame) external pure returns (int16) {
        require(frame < 30 * 44100);
        return 0;
    }
    function scene(uint256 id) public view returns (string memory) {
        _requireOwned(id);
        if (!revealed[id]) return "Sealed";
        if (id == 1) return "The sound of one hand clapping.";
        if (id == 2) return "God's silence after yet another prayer.";
        return "The silence in a crypto project's group chat after the token drops 99%.";
    }
    function tokenURI(uint256 id) public view override returns (string memory) {
        string memory line = scene(id);
        string memory title = string.concat("Proof of Silence #000", id.toString());
        bytes memory image = abi.encodePacked(
          '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 600 600"><rect width="600" height="600" fill="#080a0b"/><circle cx="300" cy="280" r="150" fill="none" stroke="#abf6db"/><g fill="white" text-anchor="middle" font-family="monospace" font-size="20"><text x="300" y="285">',
          revealed[id] ? "00:30" : "SEALED", '</text><text x="300" y="520">',title,'</text></g></svg>');
        string memory animation = "";
        if (revealed[id]) {
            bytes memory html = abi.encodePacked(
            '<body style="background:#080a0b;color:#abf6db;text-align:center;padding:25vh 5%;font:24px Georgia"><p id="s">',title,
            '</p><button onclick="play()">Play</button><script>let t;function play(){clearTimeout(t);document.querySelector("p").textContent="',line,
            '";t=setTimeout(()=>location.reload(),30000)}</script>');
            animation = string.concat(',"animation_url":"data:text/html;base64,',Base64.encode(html),'"');
        }
        return string.concat("data:application/json;base64,", Base64.encode(abi.encodePacked(
          '{"name":"',title,'","description":"',line,'","image":"data:image/svg+xml;base64,', Base64.encode(image),'"',animation,'}')));
    }
}
