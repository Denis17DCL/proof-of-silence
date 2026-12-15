// SPDX-License-Identifier: MIT
pragma solidity 0.8.30;
import "@openzeppelin/contracts/token/ERC721/ERC721.sol";
import "@openzeppelin/contracts/utils/cryptography/MerkleProof.sol";
import "@openzeppelin/contracts/utils/Base64.sol";
import "@openzeppelin/contracts/utils/Strings.sol";

// Local cost model. Coordinator and USD feed are deliberately simulated.
contract LocalServices {
    event Request(uint id);
    function price() external pure returns(uint){return 1385e8;}
    function request(uint id) external {emit Request(id);}
    function deliver(Collection c,uint id,uint word) external {c.assign(id,word);}
}
contract Collection is ERC721 {
    using Strings for uint;
    LocalServices immutable services;
    address payable immutable treasury;
    bytes32 public immutable root;
    uint public supply;
    uint public processed;
    uint16[9] private remaining=[uint16(250),250,200,150,80,10,9,1,50];
    mapping(uint=>uint16) private swaps;
    mapping(uint=>uint) private boost;
    mapping(uint=>uint) public assigned;
    mapping(uint=>string) private info;
    event MetadataUpdate(uint256 _tokenId);
    event Assigned(uint indexed id,uint slot);
    constructor(bytes32 commitment,LocalServices oracle) ERC721("Proof of Silence","POS30"){
        require(block.chainid==31337,"Local simulation only");
        services=oracle;
        treasury=payable(msg.sender);
        root=commitment;
    }
    function supportsInterface(bytes4 i) public view override returns(bool){
        return i==0x49064906||super.supportsInterface(i);
    }
    // log10(USD) in millionths, with a $100 cap
    function bonus(uint usd) public pure returns(uint){
        if(usd>=100e18)return 2e6;
        uint bits;
        while(usd>=2e18){usd/=2;bits+=1<<20;}
        for(uint i=20;i>0;){
            --i;
            usd=usd*usd/1e18;
            if(usd>=2e18){usd/=2;bits+=1<<i;}
        }
        return bits*301030>>20;
    }
    function mint() external payable {
        uint usd=msg.value*services.price()/1e8;
        require(usd>=1e18 && supply<1000);
        uint id=++supply;
        boost[id]=bonus(usd);
        services.request(id);
        _safeMint(msg.sender,id);
    }
    function assign(uint id,uint word) external {
        require(msg.sender==address(services)&&id==processed+1&&id<=supply);
        processed=id;
        uint b=boost[id];
        delete boost[id];
        uint16[9] memory sizes=[uint16(250),250,200,150,80,10,9,1,50];
        uint[9] memory weights;
        uint total;
        for(uint i;i<9;i++){
            weights[i]=remaining[i]*(1e6+(i==5?3*b/2:i==6?2*b:i==7?4*b:0));
            total+=weights[i];
        }
        uint draw=word%total;
        uint16 start=1;
        for(uint i;i<9;i++){
            if(draw>=weights[i]){draw-=weights[i]; start+=sizes[i];continue;}
            uint16 pos=start+uint16(draw*remaining[i]/weights[i]);
            uint16 last=start+(--remaining[i]);
            uint16 slot=swaps[pos]==0?pos:swaps[pos];
            if(pos!=last)swaps[pos]=swaps[last]==0?last:swaps[last];
            assigned[id]=slot;
            emit Assigned(id,slot);
            return;
        }
        revert();
    }
    function reveal(uint id,string calldata data,bytes32 salt,bytes32[] calldata proof) external {
        uint slot=assigned[id];
        require(ownerOf(id)==msg.sender&&slot!=0&&bytes(info[id]).length==0&&bytes(data).length>0);
        require(MerkleProof.verifyCalldata(proof,root,keccak256(abi.encode(slot,data,salt))));
        info[id]=data;
        emit MetadataUpdate(id);
    }
    function withdraw() external {
        (bool ok,)=treasury.call{value:address(this).balance}("");
        require(ok);
    }
    function sample(uint frame) external pure returns(int16){require(frame<1323000);return 0;}
    function tokenURI(uint id) public view override returns(string memory){
        _requireOwned(id);
        string memory title=string.concat("Proof of Silence #",id.toString());
        string memory data=info[id];
        bool sealed_=bytes(data).length==0;
        bool absolute=assigned[id]==950;
        bytes memory svg=abi.encodePacked('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 600 600"><rect width="600" height="600" fill="#080a0b"/>',
          absolute&&!sealed_?"":string.concat('<circle cx="300" cy="300" r="175" fill="none" stroke="#abf6db"/><text x="300" y="300" text-anchor="middle" fill="white">',title,sealed_?" SEALED":" 00:30","</text>"),"</svg>");
        return string.concat("data:application/json;base64,",Base64.encode(abi.encodePacked('{"name":"',title,'","image":"data:image/svg+xml;base64,',Base64.encode(svg),'",',sealed_?'"description":"Sealed"':data,'}')));
    }
}
