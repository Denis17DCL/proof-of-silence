// SPDX-License-Identifier: MIT
pragma solidity 0.8.30;
import "@openzeppelin/contracts/token/ERC721/ERC721.sol";
import "@openzeppelin/contracts/utils/Base64.sol";
import "@openzeppelin/contracts/token/common/ERC2981.sol";
import "@openzeppelin/contracts/utils/ReentrancyGuard.sol";
import "@openzeppelin/contracts/utils/Strings.sol";
interface Wrapper {
 function calculateRequestPriceNative(uint32,uint32) external view returns(uint);
 function estimateRequestPriceNative(uint32,uint32,uint) external view returns(uint);
 function requestRandomWordsInNative(uint32,uint16,uint32,bytes calldata) external payable returns(uint);
}
interface Feed {
 function latestRoundData() external view returns(uint80,int256,uint,uint,uint80);
}
contract SilenceV7 is ERC721,ERC2981,ReentrancyGuard {
 using Strings for uint;
 Wrapper public wrapper;
 Feed public feed;
 function configure() private {
 if(block.chainid==11155111){
 wrapper=Wrapper(0x195f15F2d49d693cE265b4fB0fdDbE15b1850Cc1);
 feed=Feed(0x694AA1769357215DE4FAC081bf1f309aDC325306);
 }else{
  require(block.chainid==1);
  wrapper=Wrapper(0x02aae1A04f9828517b3007f83f6181900CaD910c);
  feed=Feed(0x5f4eC3Df9cbd43714FE2740f5E3616155c5b8419);
 }
 }
 uint32 constant limit=1300000;
 address public creator;
 uint public supply;
 bytes32 public constant root=0xfc32f4e0b6d2bccc4acb319b1724373acc6d0fba39026d3ff959ab7758fe1ae1;
 uint public processed;
 mapping(uint=>uint) public requests;
 mapping(uint=>uint) public offers;
 mapping(uint=>uint) private random;
 mapping(uint=>bool) public ready;
 address[25] public books;
 bytes32 public constant digest=0x14fddaeb50e82af3375fa555cc88572d6afbc6e3df616e892902cf4e0d589ff6;
 mapping(uint=>bool) public requested;
 mapping(uint=>uint) public sequence;
 uint public draws;
 function work(uint slot) public view returns(string memory){
  require(slot>0&&slot<=1000);
  address book=books[(slot-1)/40];
  uint pos=1+2*((slot-1)%40);
  uint start;
  uint len;
  assembly ("memory-safe"){
   extcodecopy(book,0,pos,4)
   start:=shr(240,mload(0))
   len:=sub(and(shr(224,mload(0)),65535),start)
  }
  bytes memory data=new bytes(len);
  assembly ("memory-safe"){extcodecopy(book,add(data,32),start,len)}
  return string(data);
 }
 function inventory() external view returns(uint16[9] memory){return remaining;}
 function page(uint start,uint end) external view returns(uint[] memory rows){
  require(start>0&&end<=supply+1&&end-start<=100);
  rows=new uint[](end-start);
  for(uint j=start;j<end;j++) rows[j-start]=(requested[j]?uint(1)<<254:0)|(published(j)?uint(1)<<255:0)|uint(uint160(ownerOf(j)))|(assigned[j]<<160)|(offers[j]<<176);
 }
 uint16[9] private remaining=[uint16(250),250,200,150,80,10,9,1,50];
 mapping(uint=>uint16) private swaps;
 mapping(uint=>uint) public boost;
 mapping(uint=>uint) public assigned;
 event MetadataUpdate(uint256 _tokenId);
 event Requested(uint indexed id,uint indexed requestId,uint offerCents,uint fee);
 event Assigned(uint indexed id,uint slot);
 event Refunded(uint indexed id,uint amount);
 address payable public treasury;
 bool public saleOpen;
 event SaleChanged(bool open);
 function setSale(bool open) external {
  require(msg.sender==creator);
  saleOpen=open;
  emit SaleChanged(open);
 }
 constructor(address payable recipient,address[25] memory pages) ERC721("Proof of Silence","POS"){
  configure();
  bytes32[25] memory hashes;
  for(uint i;i<25;i++)hashes[i]=pages[i].codehash;
  require(keccak256(abi.encode(hashes))==digest,"Catalog mismatch");
  books=pages;
  require(recipient!=address(0)&&recipient!=msg.sender);
  treasury=recipient;
  _setDefaultRoyalty(recipient,750);
  creator=msg.sender;
 }
 function supportsInterface(bytes4 i) public view override(ERC721,ERC2981) returns(bool){
  return i==0x49064906||super.supportsInterface(i);
 }
 function price() public view returns(uint){
  (,int p,,uint t,)=feed.latestRoundData();
  require(p>0 && t<=block.timestamp && block.timestamp-t<(block.chainid==1?2 hours:26 hours),"Feed stale");
  return uint(p);
 }
 function revealFee(uint gasPrice) external view returns(uint){
  return wrapper.estimateRequestPriceNative(limit,1,gasPrice);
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
 function mint(uint art) external payable nonReentrant {
  require(saleOpen,"Sale closed");
  require(supply<1000);
  uint usd=art*price()/1e8;
  require(usd>=1e18 && msg.value==art,"Refresh quote");
  uint id=++supply;
  boost[id]=bonus(usd);
  offers[id]=usd/1e16;
  _safeMint(msg.sender,id);
  (bool sent,)=treasury.call{value:art}("");require(sent);
 }
 function reveal(uint id) external payable nonReentrant {
  require(ownerOf(id)==msg.sender&&!requested[id],"Unavailable");
  uint fee=wrapper.calculateRequestPriceNative(limit,1);
  require(msg.value>=fee,"Refresh quote");
  requested[id]=true;
  sequence[++draws]=id;
  bytes memory extra=abi.encodeWithSelector(bytes4(keccak256("VRF ExtraArgsV1")),true);
  uint pending=wrapper.requestRandomWordsInNative{value:fee}(limit,block.chainid==1?12:3,1,extra);
  require(pending!=0);requests[pending]=id;
  emit Requested(id,pending,offers[id],fee);
  if(msg.value>fee)refund(id,payable(msg.sender),msg.value-fee);
 }
 function rawFulfillRandomWords(uint requestId,uint256[] calldata words) external {
  uint id=requests[requestId];
  require(msg.sender==address(wrapper)&&id!=0);
  delete requests[requestId];
  random[id]=words[0];
  ready[id]=true;
  settle();
 }
 function settle() public {
  for(uint i;i<2&&ready[sequence[processed+1]];i++){
   uint id=sequence[++processed];
   assign(id,random[id]);
   delete random[id];delete ready[id];
  }
 }
 function assign(uint id,uint word) private {
        uint b=boost[id];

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
            emit MetadataUpdate(id);emit Assigned(id,slot);
            return;
        }
        revert();
    }
 function published(uint id) public view returns(bool){return assigned[id]!=0;}
 mapping(address=>uint) public refundCredit;
 event RefundDeferred(uint indexed id,address indexed payer,uint amount);
 event RefundClaimed(address indexed payer,address indexed recipient,uint amount);

 function claimRefund(address payable recipient) external nonReentrant {
  uint amount=refundCredit[msg.sender];
  require(amount!=0 && recipient!=address(0));
  delete refundCredit[msg.sender];
  (bool sent,)=recipient.call{value:amount}("");
  require(sent);
  emit RefundClaimed(msg.sender,recipient,amount);
 }

 function refund(uint id,address payable payer,uint amount) private {
  (bool ok,)=payer.call{value:amount,gas:20000}("");
  if(ok)emit Refunded(id,amount);
  else {
   refundCredit[payer]+=amount;
   emit RefundDeferred(id,payer,amount);
  }
 }
 function sampleAt(uint index) external pure returns(int16){
  require(index<1323000);
  return 0;
 }
 function tokenURI(uint id) public view override returns(string memory){
  _requireOwned(id);
  string memory title=string.concat("Proof of Silence #",id.toString());
  bool blank=published(id)&&assigned[id]==950;
  string memory rings="";
  if(!blank){
   for(uint i;i<15;i++)rings=string.concat(rings,'<ellipse cx="300" cy="270" rx="170" ry="',uint(80+id%81).toString(),'" transform="rotate(',(id+12*i).toString(),' 300 270)"/>');
   rings=string.concat('<g fill="none" stroke="#abf6db" opacity=".6">',rings,'</g><text x="300" y="535" text-anchor="middle" fill="white">',title,'</text>');
  }
  bytes memory svg=abi.encodePacked('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 600 600"><rect width="600" height="600" fill="#080a0b"/>',rings,'</svg>');
  string memory data=published(id)?work(assigned[id]):'"description":"Sealed"';
  string memory player="";
  if(published(id)){
   bytes memory html=abi.encodePacked('<meta charset="utf-8"><body style="background:#080a0b;color:#abf6db;text-align:center;padding:24vh 5%;font:24px Georgia"><p>',title,'</p><button>Play</button><script>const b=document.querySelector("button"),p=document.querySelector("p"),m={',data,'};let t;const audio=new Float32Array(30*44100);b.onclick=()=>{if(t)return stopIt();if(audio.some(v=>v!==0))throw Error();p.textContent=m.description||"Listening to ...";let n=30;b.textContent="Stop 30";t=setInterval(()=>{b.textContent="Stop "+--n;if(!n)stopIt()},1000)};function stopIt(){clearInterval(t);t=null;b.textContent="Play";p.textContent="',title,'"}</script>');
   player=string.concat(',"animation_url":"data:text/html;base64,',Base64.encode(html),'"');
  }
  return string.concat("data:application/json;base64,",Base64.encode(abi.encodePacked('{"name":"',title,'","image":"data:image/svg+xml;base64,',Base64.encode(svg),'",',data,player,'}')));
 }
}
