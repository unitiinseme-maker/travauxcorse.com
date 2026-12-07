// QR Code Model 2, version 12-L, byte mode, mask 0. ISO/IEC 18004.
module.exports=function campaignQR(value){
 const bytes=Buffer.from(value,'utf8'), n=65;
 if(bytes.length>367)throw Error('Lien trop long');
 const bits=[];const add=(v,k)=>{for(let i=k-1;i>=0;i--)bits.push((v>>>i)&1);};
 add(4,4);add(bytes.length,16);for(const x of bytes)add(x,8);
 add(0,Math.min(4,370*8-bits.length));while(bits.length%8)bits.push(0);
 const data=[];for(let i=0;i<bits.length;i+=8)data.push(bits.slice(i,i+8).reduce((a,v)=>a*2+v,0));
 for(let pad=0;data.length<370;pad++)data.push(pad%2?17:236);
 const mul=(a,b)=>{let r=0;while(b){if(b&1)r^=a;b>>>=1;a<<=1;if(a&256)a^=285;}return r;};
 let gen=[1],root=1;for(let i=0;i<24;i++){const next=Array(gen.length+1).fill(0);gen.forEach((v,j)=>{next[j]^=v;next[j+1]^=mul(v,root);});gen=next;root=mul(root,2);}
 const blocks=[],ecc=[];let offset=0;
 for(const len of [92,92,93,93]){const block=data.slice(offset,offset+len);offset+=len;blocks.push(block);const rem=block.concat(Array(24).fill(0));for(let i=0;i<len;i++){const v=rem[i];for(let j=0;j<gen.length;j++)rem[i+j]^=mul(gen[j],v);}ecc.push(rem.slice(len));}
 const stream=[];for(let i=0;i<93;i++)for(const block of blocks)if(i<block.length)stream.push(block[i]);for(let i=0;i<24;i++)for(const block of ecc)stream.push(block[i]);
 const grid=Array.from({length:n},()=>Array(n).fill(null));
 const set=(x,y,v)=>{if(x>=0&&y>=0&&x<n&&y<n)grid[y][x]=!!v;};
 for(let i=0;i<n;i++){set(6,i,i%2===0);set(i,6,i%2===0);}
 for(const [cx,cy] of [[3,3],[n-4,3],[3,n-4]])for(let dy=-4;dy<=4;dy++)for(let dx=-4;dx<=4;dx++){const d=Math.max(Math.abs(dx),Math.abs(dy));set(cx+dx,cy+dy,d!==2&&d!==4);}
 for(const cy of [6,32,58])for(const cx of [6,32,58]){if((cx===6&&cy===6)||(cx===58&&cy===6)||(cx===6&&cy===58))continue;for(let dy=-2;dy<=2;dy++)for(let dx=-2;dx<=2;dx++)set(cx+dx,cy+dy,Math.max(Math.abs(dx),Math.abs(dy))!==1);}
 let rem=8;for(let i=0;i<10;i++)rem=(rem<<1)^((rem>>>9)*0x537);const fmt=((8<<10)|rem)^0x5412;const bit=(v,i)=>(v>>>i)&1;
 for(let i=0;i<=5;i++)set(8,i,bit(fmt,i));set(8,7,bit(fmt,6));set(8,8,bit(fmt,7));set(7,8,bit(fmt,8));for(let i=9;i<15;i++)set(14-i,8,bit(fmt,i));for(let i=0;i<8;i++)set(n-1-i,8,bit(fmt,i));for(let i=8;i<15;i++)set(8,n-15+i,bit(fmt,i));set(8,n-8,1);
 rem=12;for(let i=0;i<12;i++)rem=(rem<<1)^((rem>>>11)*0x1f25);const ver=(12<<12)|rem;for(let i=0;i<18;i++){const a=n-11+i%3,b=Math.floor(i/3);set(a,b,bit(ver,i));set(b,a,bit(ver,i));}
 let k=0;for(let right=n-1;right>=1;right-=2){if(right===6)right=5;for(let v=0;v<n;v++){const y=((right+1)&2)===0?n-1-v:v;for(let j=0;j<2;j++){const x=right-j;if(grid[y][x]!==null)continue;const raw=k<stream.length*8?bit(stream[k>>>3],7-(k&7)):0;grid[y][x]=!!(raw^((x+y)%2===0));k++;}}}
 if(k!==stream.length*8)throw Error('Matrice QR incorrecte');
 return grid;
};
