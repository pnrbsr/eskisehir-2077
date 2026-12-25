// Local projected metres around the midpoint of the İki Eylül tram crossing.
export function inAdalarPilot(x:number,z:number){
  return (x+72.715)**2+(z+21.315)**2<=500**2;
}

// Sources establish a postal address only. Leave map coordinates and door positions independent.
export const addressRecords=new Map<number,{street:string;number:string;district:string;url:string}>([
  [4545219389,{street:'Porsuk Bulvarı',number:'11–11 B',district:'İstiklal',url:'https://www.starbucks.com.tr/magazalar'}],
  [-260031,{street:'Porsuk Bulvarı',number:'25/B',district:'İstiklal',url:'https://gloriajeans.com.tr/pages/subeler'}],
  [8815688786,{street:'Cengiz Topel Caddesi',number:'34/1',district:'Cumhuriye',url:'https://eskisehir.pol.tr/polis-merkezi-amirlikleri'}],
  [1374860912,{street:'Dinçer Sokak',number:'5',district:'Cumhuriye',url:'https://www.tepebasi.bel.tr/stratejikplan/FaaliyetRaporu2012.pdf#page=21'}],
  [273506081,{street:'İki Eylül Caddesi',number:'53',district:'Arifiye',url:'https://www.eskisehir.bel.tr/iletisim'}],
]);
