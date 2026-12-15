// SPDX-License-Identifier: MIT
pragma solidity 0.8.30;
import "@openzeppelin/contracts/token/ERC721/ERC721.sol";
import "@openzeppelin/contracts/utils/Base64.sol";
import "@openzeppelin/contracts/utils/Strings.sol";
interface Wrapper {
 function calculateRequestPriceNative(uint32,uint32) external view returns(uint);
 function estimateRequestPriceNative(uint32,uint32,uint) external view returns(uint);
 function requestRandomWordsInNative(uint32,uint16,uint32,bytes calldata) external payable returns(uint);
}
interface Feed {
 function latestRoundData() external view returns(uint80,int256,uint,uint,uint80);
}
contract Direct is ERC721 {
 using Strings for uint;
 Wrapper constant wrapper=Wrapper(0x195f15F2d49d693cE265b4fB0fdDbE15b1850Cc1);
 Feed constant feed=Feed(0x694AA1769357215DE4FAC081bf1f309aDC325306);
 uint32 constant limit=600000;
 address public creator;
 uint public supply;
 uint public pending;
 uint16[9] private remaining=[uint16(24),24,20,15,8,2,1,1,5];
 mapping(uint=>uint16) private swaps;
 mapping(uint=>uint) public boost;
 mapping(uint=>uint) public assigned;
 event MetadataUpdate(uint256 _tokenId);
 event Requested(uint indexed id,uint indexed requestId,uint art,uint fee);
 event Assigned(uint indexed id,uint slot);
 constructor() ERC721("Proof of Silence - Direct Study","POSD"){
  require(block.chainid==11155111);
  creator=msg.sender;
 }
 function supportsInterface(bytes4 i) public view override returns(bool){
  return i==0x49064906||super.supportsInterface(i);
 }
 function price() public view returns(uint){
  (,int p,,uint t,)=feed.latestRoundData();
  require(p>0 && t<=block.timestamp && block.timestamp-t< 26 hours,"Feed stale");
  return uint(p);
 }
 function quote(uint gasPrice) external view returns(uint,uint){
  return (price(),wrapper.estimateRequestPriceNative(limit,1,gasPrice));
 }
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
 function mint(uint art) external payable {
  require(msg.sender==creator && pending==0 && supply<100);
  uint usd=art*price()/1e8;
  uint fee=wrapper.calculateRequestPriceNative(limit,1);
  require(usd>=1e18 && msg.value>=art+fee,"Refresh quote");
  uint id=++supply;
  boost[id]=bonus(usd);
  bytes memory extra=abi.encodeWithSelector(bytes4(keccak256("VRF ExtraArgsV1")),true);
  pending=wrapper.requestRandomWordsInNative{value:fee}(limit,3,1,extra);
  require(pending!=0);
  emit Requested(id,pending,art,fee);
  _safeMint(msg.sender,id);
  // Personal study: return the simulated artwork price and unused fee cap.
  (bool ok,)=payable(msg.sender).call{value:msg.value-fee}("");
  require(ok);
 }
 function rawFulfillRandomWords(uint requestId,uint256[] calldata words) external {
  require(msg.sender==address(wrapper)&&requestId==pending&&pending!=0);
  pending=0;
  uint id=supply;
  uint word=words[0];
        uint b=boost[id];
        
        uint16[9] memory sizes=[uint16(24),24,20,15,8,2,1,1,5];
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
            emit MetadataUpdate(id);emit Assigned(id,slot);
            return;
        }
        revert();
    }
 function category(uint s) public pure returns(string memory){
  if(s==0)return "Sealed";
  if(s<=24)return "Awkward";
  if(s<=48)return "Funny";
  if(s<=68)return "Social";
  if(s<=83)return "Painful";
  if(s<=91)return "Existential";
  if(s<=93)return "Super Rare";
  if(s==94)return "Sacred";
  if(s==95)return "Absolute";
  return "Art";
 }
 function scene(uint s) public pure returns(string memory){
  if(s==0||s==95)return "";
  if(s<=24)return "The silence after you wave back at someone waving past you.";
  if(s<=48)return "The silence of a cat in the next room.";
  if(s<=68)return "The silence in a crypto project chat after the token drops 99%.";
  if(s<=83)return "The silence after the last moving box leaves.";
  if(s<=91)return "The silence of the universe after you ask why.";
  if(s<=93)return "The sound of one hand clapping.";
  if(s==94)return "God's silence after yet another prayer.";
  return "The silence after the gallery sells the empty room.";
 }
 function tokenURI(uint id) public view override returns(string memory){
  _requireOwned(id);
  uint s=assigned[id];
  string memory title=string.concat("Proof of Silence #",id.toString());
  string memory svg=string.concat('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 600 600"><rect width="600" height="600" fill="#080a0b"/>',s==95?"":string.concat('<text x="300" y="300" fill="#abf6db" text-anchor="middle">',title,' / ',category(s),'</text>'),'</svg>');
  return string.concat("data:application/json;base64,",Base64.encode(abi.encodePacked('{"name":"',title,'","description":"',scene(s),'","image":"data:image/svg+xml;base64,',Base64.encode(bytes(svg)),'","attributes":[{"trait_type":"Category","value":"',category(s),'"}]}')));
 }
}
