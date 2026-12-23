// Outdoor snow-mode decorations. Everything returns foot-world coordinates.
// Keep supports on existing architecture so walking, climbing and mooring are
// unchanged. Work inside build() is deferred until a district comes into view.
import { VILLAGE_ON, VILLAGE_LOTS, LOT_FRAMES, LOT_FLOORS, villageRoadY } from './village.js';
import { villageHouse } from './townHouses.js';
import { JETTIES, JETTY, BOARDWALK, STREET_Y } from './plazaTown.js';
import { TRADE_SITES, TRADE_ROW_ON, TRADE_Z } from './tradeConfig.js';
import { GATE, RAMP, rampY } from './battery.js';
import { PARCEL } from '../tavern/parcel.js';
import { FORT } from './areas/fort.js';
import { COTTAGES, COTTAGES_ON, COL_SIZES } from './areas/cottages.js';
import { courtOn, local } from './areas/cottageWalks.js';
import { RB2, RBB_ON, _hb as bridge } from './areas/hillRound.js';

const signs = [-1, 1];
const brass = 0xa27137;
const evergreen = 0x183932;

// Short outriggers pin the holiday cables to a real wall, clear of shutters
// and the deepest veranda. Only the two ends carry weight.
function across(b, start, end, options, offset = 1.58) {
  const length = Math.hypot(end[0]-start[0], end[2]-start[2]);
  const dx = (end[0]-start[0])*offset/length, dz = (end[2]-start[2])*offset/length;
  const arm = ([x,y,z], sign) => {
    const tip = [x+sign*dx, y, z+sign*dz];
    b.rod([x,y,z], tip, .047, evergreen);
    b.rod([x,y-.51,z], tip, .033, brass);
    return tip;
  };
  b.string(arm(start,1), arm(end,-1), options);
}

// The fitted drip edges of the four trade halls are at different heights.
// Both distant shells and walk-in buildings preserve these extents.
const trim = {
  outfit_store:[9.595,6.55], ship_store:[8.683,6.47],
  marketplace:[9.06,6.52], fishmarket:[7.53,6.46],
};
const cottageTrim = { balcony:7.35, dormer:6.84, gabled:7.35, garden:4.65 };

export function winterDistricts({FM, CO, foot, ground, low}) {
  const groups = [];
  function district(id, center, r, build, tavernLights=false) {
    groups.push({id, x:center[0], z:center[1], r, build, tavernLights});
  }
  const town = (lx,y,lz) => {
    const [x,z] = CO.t2w(lx,lz);
    return [x,y,z];
  };
  const step = low ? .88 : .65;
  const [x0,z0] = CO.t2w(0,0), [x1,z1] = CO.t2w(1,0);
  const along = [x1-x0,0,z1-z0];

  if (VILLAGE_ON && FM?.PV?.VILLAGE_ON !== false) {
    // Each lot has its own surveyed threshold and a 2- or 3-storey facade.
    const roofs = (b, rum) => {
      for (const [i,lot] of VILLAGE_LOTS.entries()) {
        if (lot.usa) continue;
        const spec = villageHouse(lot);
        if ((spec.street === 'Rum Row') !== rum) continue;
        const {fx,fz,nx,nz} = LOT_FRAMES[i];
        const eave = u => town(fx+nz*u+nx*.29, LOT_FLOORS[i]+spec.h-.055, fz-nx*u+nz*.29);
        const n = Math.ceil(spec.w/12);
        for (let j=0;j<n;j++) {
          b.string(eave((j/n-.5)*spec.w), eave(((j+1)/n-.5)*spec.w),
            {sag:.38, spacing:step*1.45, palette:lot.n%3 === 1 ? 'ruby' : 'warm'});
        }
      }
    };
    district('rum-row', CO.t2w(-70,-115), 57, b => {
      roofs(b,true);
      // Stop where Powder Lane leaves an opening in the south row.
      for (const [i,x] of [-106,-95,-84,-72,-61,-53,-32,-21].entries()) {
        const y = villageRoadY(x,-115)+6.92;
        across(b,town(x,y,-120.4),town(x,y,-110.5),
          {sag:.71,spacing:step,palette:i%2 ? 'rainbow':'warm',pendant:i%3===0 ? 'star':null});
      }
    });
    district('village-lanes',CO.t2w(-80,-82),74,b => {
      roofs(b,false);
      for (const [x0,x1,stations] of [
        [-122.6,-110.4,[-99,-78,-57,-36]],
        [-50.1,-36.9,[-105,-92]], [-76.6,-58.9,[-68,-54]],
      ]) {
        for (const z of stations) {
          const y = villageRoadY((x0+x1)*.5,z)+6.8;
          across(b,town(x0,y,z),town(x1,y,z),{sag:.88,spacing:step*1.12,palette:'rainbow'});
        }
      }
    });
  }

  if (TRADE_ROW_ON) district('market-arcade',CO.t2w(18,-30),74,b => {
    for (const site of TRADE_SITES) {
      const [rise,front] = trim[site.id] || [7,6.4];
      const anchor = x => town(site.lx+x,STREET_Y+rise-.05,TRADE_Z+front+.08);
      const half = site.w*.5;
      for (const sign of signs) b.string(anchor(sign*half),anchor(0),{
        sag:.57, spacing:step, palette:site.id==='fishmarket'?'ice':'warm',
        pine:site.id==='marketplace', icicles:!low && site.id==='outfit_store',
      });
      b.bow(anchor(0),along,.4);
    }
  });

  district('harbor-jetties',CO.t2w(-46,32),121,b => {
    // Each jetty has a pair of torch posts at its root and another at its tip.
    // Stay across each pier's width, never across a sailing or boarding lane.
    for (const jetty of JETTIES) {
      for (const outer of [false,true]) {
        const z = outer ? JETTY.lz1-1 : BOARDWALK.lz1-.6;
        const half = JETTY.w*.5+(outer ? -.6 : .6);
        const endpoint = sign => town(jetty.lx+half*sign,jetty.y+4.98,z);
        for (const sign of signs) {
          // Outboard of the flame. The angled bracket is fixed to the post.
          const x = jetty.lx+half*sign;
          const stem = town(x+sign*.38,jetty.y+2.42,z);
          b.rod(town(x,jetty.y+2.16,z),stem,.053,brass);
          b.rod(stem,endpoint(sign),.049,evergreen);
        }
        b.string(endpoint(-1),endpoint(1),{
          sag:.8,spacing:step,palette:outer?'ice':'rainbow',pendant:outer?null:'star',
        });
      }
    }
  });

  district('gilded-kraken',CO.t2w(PARCEL.lx,PARCEL.lz),24,b => {
    const at = (x,y,z) => town(PARCEL.lx+x,PARCEL.y+y,PARCEL.lz+z);
    for (const side of signs) {
      // Trace the gable pitch above the lettering, leaving the three doors clear.
      const end = side*14.39;
      for (const s of signs) b.string(at(0,12.06,end),at(s*16.08,6.25,end),
        {sag:.13,spacing:step,palette:'warm',icicles:!low});
      b.rod(at(0,12.11,end),at(0,11.31,end),.025,brass);
      b.wreath(at(0,10.58,end),along,.79);
      for (const z of [-14.2,-7.1,0,7.1]) {
        b.string(at(side*16.07,6.2,z),at(side*16.07,6.2,z+7.1),
          {sag:.49,spacing:step,palette:'ruby',pine:side<0});
      }
    }
  }, true);

  district('cannon-hill',CO.t2w(148,0),31,b => {
    // The uneven rows are the parapet torch stations in battery.buildArt.
    for (const side of signs) {
      const stations = side<0 ? [121.4,148,175] : [121.4,135.5,161.5];
      const anchor = x => town(x,rampY(x)+(x<RAMP.lx0?2.29:3.39),side*4.4);
      for (let i=1;i<stations.length;i++) {
        b.string(anchor(stations[i-1]),anchor(stations[i]),{sag:.71,spacing:step*1.36,palette:'warm'});
      }
    }
    const gate = s => town(GATE.lx-GATE.pw*.5-.14,rampY(GATE.lx)+4.84,s*(GATE.hw+GATE.pd*.5));
    b.string(gate(-1),gate(1),{sag:.44,spacing:step,palette:'ruby',pine:true});
  });

  const H = foot?.H || FM?.H || ground;
  if (COTTAGES_ON && H) district('cottage-court',[-374,-134],32,b => {
    for (const c of COTTAGES) {
      // Same front-ground datum as cottageArchitecture.houseFrame. The
      // collider overhangs the plaster wall by 40 cm on each side.
      const [w,d] = COL_SIZES[c.kind], front = d*.5-.4;
      const base = courtOn ? Math.max(...[-1,0,1].map(u=>H(...local(c,u,front+.1))))+.126 : H(c.x,c.z);
      const eave = sign => {
        const [x,z] = local(c,sign*(w*.5-.48),front+.18);
        return [x,base+cottageTrim[c.kind]-.14,z];
      };
      b.string(eave(-1),eave(1),{sag:.39,spacing:step*.83,palette:c.tint%2?'rainbow':'warm',pine:true});
      b.bow(eave(1),[Math.cos(c.ry),0,-Math.sin(c.ry)],.32);
    }
  });

  district('hilltop-fort',[FORT.x,FORT.z],22,b => {
    const {x,z,half,wallTop} = FORT, y=wallTop-.28;
    // Three long curtain walls and the gatehouse cornice.
    for (const side of signs) {
      const a=side*9.62;
      for (const wall of signs) b.string([x,y,z+wall*(half+.29)],[x+a,y,z+wall*(half+.29)],
        {sag:.58,spacing:step,palette:'ice'});
      b.string([x+half+.29,y,z],[x+half+.29,y,z+a],{sag:.58,spacing:step,palette:'ice'});
    }
    const gx = x-half-.78;
    const peak = s => [gx,wallTop-.15,z+s*(FORT.gateHW+1.55)];
    b.string(peak(-1),peak(1),{sag:.84,spacing:step*.75,palette:'ruby',pendant:'star',pine:true});
    for (const s of signs) b.wreath([gx,wallTop-1.28,peak(s)[2]],[0,0,1],.59);
  });

  if (RBB_ON && bridge.L>0) {
    district('fountain-court',RB2.c,23,b => {
      // The Coliseum approach removed the fourth lamp at the castle stair.
      const [left,right,north,south]=RB2.plaza, y=RB2.y+4.27;
      const a=[left+.6,y,RB2.c[1]-7.6], c=[right-1.3,y,north+1.3], d=[right-1.3,y,south-1.3];
      b.string(a,c,{sag:.87,spacing:step*1.25,palette:'ice'});
      b.string(c,d,{sag:.75,spacing:step,palette:'rainbow',pendant:'flake'});
    });
    const {ax,az,bx,bz,yaw,half,piers,L}=bridge;
    district('high-bridge',[(ax+bx)/2,(az+bz)/2],L*.5+5,b => {
      const stations = [0,...piers,1];
      const post = (t,sign) => {
        const side=sign*(half+.55);
        return [ax+(bx-ax)*t+Math.cos(yaw)*side, bridge.yAt(t)+5.52, az+(bz-az)*t-Math.sin(yaw)*side];
      };
      for (const [i,t] of stations.entries()) {
        b.string(post(t,-1),post(t,1),{sag:.52,spacing:step,palette:'warm'});
        if (i && !low) for (const s of signs) {
          b.string(post(stations[i-1],s),post(t,s),{sag:2.53,spacing:1.28,palette:'ice'});
        }
      }
    });
  }

  for (const [i,tower] of (foot?.lighthouses || []).entries()) {
    const gallery=tower.userData?.gallery;
    if (!gallery) continue;
    const {x,y,z}=tower.position;
    district(['causeway-lighthouse','sandbar-lighthouse','southstar-lighthouse','crimson-lighthouse'][i]||'light-'+i,[x,z],8,b => {
      // Mount just below the handrail. Leave the spiral stair exit open.
      const r=gallery.railR+.12, first=gallery.yaw+gallery.gap, last=gallery.yaw+Math.PI*2-.86;
      const rail = f => {
        const a=first+f*(last-first);
        return [x+r*Math.cos(a),y+gallery.floor+1.04,z-r*Math.sin(a)];
      };
      for (let j=0;j<12;j++) b.string(rail(j/12),rail((j+1)/12),
        {sag:.09,spacing:.49,palette:j%2?'ruby':'warm'});
    });
  }
  return groups;
}
