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
            '{"name":"Proof of Silence","description":"1,000 moments of silence. Each track lasts 30 seconds.","external_link":"https://proofofsilence.art","image":"data:image/svg+xml;base64,',
            image,
            '","seller_fee_basis_points":',
            bps.toString(),
            ',"fee_recipient":"',
            Strings.toHexString(receiver),
            '"}'
        );
        return string.concat('data:application/json;base64,', Base64.encode(json));
    }
    function sealedData(uint slot) private pure returns (string memory) {
        if (slot == 0) return '"description":"Sealed"';
        string[9] memory names = [
            'Awkward',
            'Funny',
            'Social',
            'Painful',
            'Existential',
            'Super Rare',
            'Sacred',
            'Absolute',
            'Art'
        ];
        return
            string.concat(
                '"description":"Sealed","attributes":[{"trait_type":"Category","value":"',
                names[Distribution.category(slot)],
                ' Silence"}]'
            );
    }
    function render(uint id, string memory body, uint slot) internal pure returns (string memory) {
        bool inscribed = bytes(body).length != 0;
        string memory title = string.concat('Proof of Silence #', id.toString());
        bool blank = inscribed && Distribution.category(slot) == Distribution.ABSOLUTE;
        string memory rings = '';
        if (!blank) {
            for (uint i; i < 15; i++)
                rings = string.concat(
                    rings,
                    '<ellipse cx="300" cy="270" rx="170" ry="',
                    uint(80 + (id % 81)).toString(),
                    '" transform="rotate(',
                    (id + 12 * i).toString(),
                    ' 300 270)"/>'
                );
            rings = string.concat(
                '<g fill="none" stroke="#abf6db" opacity=".6">',
                rings,
                '</g><text x="300" y="535" text-anchor="middle" fill="white">',
                title,
                '</text>'
            );
        }
        bytes memory svg = abi.encodePacked(
            '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 600 600"><rect width="600" height="600" fill="#080a0b"/>',
            rings,
            '</svg>'
        );
        string memory data = inscribed ? body : sealedData(slot);
        string memory player = '';
        if (inscribed) {
            bytes memory html = abi.encodePacked(
                '<meta charset="utf-8"><body style="background:#080a0b;color:#abf6db;text-align:center;padding:24vh 5%;font:24px Georgia"><p>',
                title,
                '</p><button>Play</button><script>',
                'const b=document.querySelector("button"),p=document.querySelector("p");',
                'const m=JSON.parse(new TextDecoder().decode(Uint8Array.from(atob("',
                Base64.encode(bytes(string.concat('{', data, '}'))),
                '"),c=>c.charCodeAt(0))));',
                'const buffer=new AudioBuffer({numberOfChannels:1,length:1323000,sampleRate:44100});',
                'const audio=buffer.getChannelData(0);let ctx,source,timer;',
                'b.onclick=()=>{if(source)return stopIt();if(audio.some(v=>v!==0))throw Error();',
                'ctx??=new AudioContext();ctx.resume();source=ctx.createBufferSource();',
                'source.buffer=buffer;source.connect(ctx.destination);source.onended=stopIt;source.start();',
                'p.textContent=m.description||"Listening to ...";let n=30;b.textContent="Stop 30";',
                'timer=setInterval(()=>{b.textContent="Stop "+Math.max(0,--n)},1000)};',
                'function stopIt(){clearInterval(timer);source.onended=null;source.stop();source.disconnect();',
                'source=null;b.textContent="Play";p.textContent="',
                title,
                '"}</script>'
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
