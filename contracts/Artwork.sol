// SPDX-License-Identifier: MIT
pragma solidity 0.8.30;
import {Base64} from '@openzeppelin/contracts/utils/Base64.sol';
import {Strings} from '@openzeppelin/contracts/utils/Strings.sol';

import {Distribution} from './Distribution.sol';
library Artwork {
    using Strings for uint;
    function collection(address receiver, uint bps) internal pure returns (string memory) {
        string memory image = Base64.encode(
            bytes(
                '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 500 500"><rect width="500" height="500" fill="#080a0b"/><g stroke="#abf6db" fill="none"><circle cx="250" cy="250" r="180"/><circle cx="250" cy="250" r="170"/></g><circle cx="250" cy="250" r="6" fill="#abf6db"/></svg>'
            )
        );
        bytes memory json = abi.encodePacked(
            '{"name":"Proof of Silence","description":"1,000 moments of silence. Each track lasts 30 seconds. All audio is independently generated. Cultural references imply no affiliation or endorsement.","external_link":"https://proofofsilence.art","image":"data:image/svg+xml;base64,',
            image,
            '","rarity":{"trait_count":"exclude","traits":[{"trait_type":"Score","mode":"higher_is_rarer"},{"trait_type":"Rank","mode":"exclude"},{"trait_type":"Theme","mode":"exclude"},{"trait_type":"Description Form","mode":"exclude"},{"trait_type":"Awkwardness","mode":"exclude"},{"trait_type":"Emptiness","mode":"exclude"},{"trait_type":"Loneliness","mode":"exclude"},{"trait_type":"Inner Peace","mode":"exclude"},{"trait_type":"Emotional Damage","mode":"exclude"},{"trait_type":"Spiritual Depth","mode":"exclude"},{"trait_type":"Unspoken Words","mode":"exclude"},{"trait_type":"Artistic Pretentiousness","mode":"exclude"},{"trait_type":"Historical Significance","mode":"exclude"},{"trait_type":"Market Delusion","mode":"exclude"},{"trait_type":"Conceptual Density","mode":"exclude"},{"trait_type":"Financial Regret","mode":"exclude"},{"trait_type":"Imaginary Value","mode":"exclude"},{"trait_type":"Commercial Exploitation","mode":"exclude"}]},"seller_fee_basis_points":',
            bps.toString(),
            ',"fee_recipient":"',
            Strings.toHexString(receiver),
            '"}'
        );
        return string.concat('data:application/json;base64,', Base64.encode(json));
    }
    function categoryName(uint slot) private pure returns (string memory) {
        string[10] memory names = [
            'Awkward',
            'Funny',
            'Social',
            'Painful',
            'Existential',
            'Super Rare',
            'Sacred',
            'Absolute',
            'Art',
            'Historical'
        ];
        return string.concat(names[Distribution.category(slot)], ' Silence');
    }
    function sealedData(uint slot) private pure returns (string memory) {
        if (slot == 0) return '"description":"Sealed"';
        return
            string.concat(
                '"description":"Sealed","attributes":[{"trait_type":"Category","value":"',
                categoryName(slot),
                '"}]'
            );
    }
    function rankLabel(bytes memory body) private pure returns (string memory) {
        bytes memory marker = bytes('"trait_type":"Rank","value":');
        for (uint i; i + marker.length < body.length; ++i) {
            if (body[i] != '"') continue;
            uint j;
            while (j < marker.length && body[i + j] == marker[j]) ++j;
            if (j != marker.length) continue;
            uint rank;
            for (
                uint pos = i + j;
                pos < body.length && body[pos] >= '0' && body[pos] <= '9';
                ++pos
            ) {
                rank = rank * 10 + uint8(body[pos]) - 48;
                if (rank > 1000) return '';
            }
            if (rank > 0) return string.concat('Rank #', rank.toString());
        }
        return '';
    }
    function cover(
        uint id,
        uint slot,
        bool inscribed,
        string memory rank
    ) private pure returns (bytes memory) {
        uint k = Distribution.category(slot);
        if (inscribed && k == Distribution.ABSOLUTE)
            return
                bytes(
                    '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 600 600"><rect width="600" height="600"/></svg>'
                );
        string[10] memory colors = [
            '#a2f5db',
            '#ffcf76',
            '#89ccff',
            '#ff8c9a',
            '#b7a2ff',
            '#ff94e1',
            '#ffe69e',
            '#000000',
            '#ff9972',
            '#e2caaa'
        ];
        string memory ink = inscribed ? colors[k] : '#68827e';
        uint seed = uint(keccak256(abi.encode(id, slot)));
        uint n = inscribed ? 21 + (seed % 15) : 16;
        uint radius = inscribed ? 114 + ((seed >> 8) % 55) : 125;
        string memory rings = '';
        for (uint i; i < n; ++i) {
            rings = string.concat(
                rings,
                '<ellipse rx="205" ry="',
                radius.toString(),
                '" transform="rotate(',
                ((inscribed ? (seed >> 16) % 180 : 0) + (180 * i) / n).toString(),
                ')"/>'
            );
        }
        return
            abi.encodePacked(
                '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 600 600"><rect width="600" height="600" fill="#080a0b"/><g transform="translate(300 263)" stroke="',
                ink,
                '" stroke-width="1.4" fill="none" opacity="',
                inscribed ? '0.88' : '0.55',
                '">',
                rings,
                '</g><g text-anchor="middle" fill="',
                ink,
                '"><text x="300" y="271" font-family="sans-serif" font-size="20" font-weight="600">',
                rank,
                '</text></g><g text-anchor="middle" fill="',
                ink,
                '"><text x="300" y="527" font-size="31" font-family="serif">',
                inscribed ? categoryName(slot) : 'SEALED',
                '</text><text x="300" y="565" font-size="17" letter-spacing="3" font-family="sans-serif" fill="#aeBCbb">PROOF OF SILENCE  #',
                id.toString(),
                '</text></g></svg>'
            );
    }
    function render(uint id, string memory body, uint slot) internal pure returns (string memory) {
        bool inscribed = bytes(body).length != 0;
        string memory title = string.concat('Proof of Silence #', id.toString());
        string memory rank = rankLabel(bytes(body));
        bytes memory svg = cover(id, slot, inscribed, rank);
        string memory data = inscribed ? body : sealedData(slot);
        string memory player = '';
        if (inscribed) {
            bytes memory html = abi.encodePacked(
                '<meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><style>',
                'body{margin:0;background:#080a0b;color:#abf6db;text-align:center;display:grid;place-content:center;min-height:100vh;font:14px Arial,sans-serif}main{width:86vw;max-width:680px;padding:5vh 0}small{letter-spacing:2px;text-transform:uppercase;color:#9eafab}p{font:clamp(18px,5vmin,34px)/1.24 Georgia,serif;margin:5vh 0;overflow-wrap:anywhere}button{border:1px solid;border-radius:99px;background:transparent;color:inherit;font:inherit;padding:12px 30px;cursor:pointer}button:hover,button:focus-visible{background:#abf6db;color:#080a0b}aside{margin:5vh auto 3vh;display:flex;gap:12px;align-items:center;font:13px monospace}i{height:2px;background:#243e39;flex:1}u{display:block;height:100%;background:#abf6db;width:0}#ref{color:#aabcb6}</style>',
                '<main><small>',
                title,
                bytes(rank).length > 0 ? ' &nbsp; / &nbsp; ' : '',
                rank,
                '</small><p>',
                categoryName(slot),
                '</p><div id="ref"></div><aside><span>0:00</span><i><u></u></i>0:30</aside><button>Play</button></main><script>',
                'const b=document.querySelector("button"),p=document.querySelector("p");',
                'const ref=document.getElementById("ref");const m=JSON.parse(new TextDecoder().decode(Uint8Array.from(atob("',
                Base64.encode(bytes(string.concat('{', data, '}'))),
                '"),c=>c.charCodeAt(0))));',
                'const label=m.work_title||p.textContent;p.textContent=label;ref.textContent=m.reference?"Reference: "+m.reference:"";const buffer=new AudioBuffer({numberOfChannels:1,length:1323000,sampleRate:44100});',
                'const audio=buffer.getChannelData(0);let ctx,source,timer;',
                'b.onclick=()=>{if(source)return stopIt();if(audio.some(v=>v!==0))throw Error();',
                'ctx??=new AudioContext();ctx.resume();source=ctx.createBufferSource();',
                'source.buffer=buffer;source.connect(ctx.destination);source.onended=stopIt;source.start();',
                'p.textContent=m.description||"Listening to "+String.fromCharCode(8230);const t=ctx.currentTime;b.textContent="Stop";',
                'timer=setInterval(()=>draw(Math.min(30,ctx.currentTime-t)),100)};function draw(n){document.querySelector("u").style.width=n/30*100+"%";document.querySelector("span").textContent="0:"+String(Math.floor(n)).padStart(2,"0")}',
                'function stopIt(){clearInterval(timer);source.onended=null;source.stop();source.disconnect();',
                'source=null;draw(0);b.textContent="Play";p.textContent=label}</script>'
            );
            player = string.concat(
                ',"animation_url":"data:text/html;base64,',
                Base64.encode(html),
                '"'
            );
        }
        return
            string.concat(
                'data:application/json;base64,',
                Base64.encode(
                    abi.encodePacked(
                        '{"name":"',
                        title,
                        bytes(rank).length > 0 ? unicode' · ' : '',
                        rank,
                        '","image":"data:image/svg+xml;base64,',
                        Base64.encode(svg),
                        '",',
                        data,
                        player,
                        '}'
                    )
                )
            );
    }
}
