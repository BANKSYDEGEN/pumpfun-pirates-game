// Shipboard truck carriage. X runs out through the port. All woodwork
// stays inboard of the muzzle, including the forward pair of trucks.
import * as THREE from 'three';

export function addCarriage({box, add, lite}, {rear, front, axis, r, width}) {
  const length = front - rear, pin = rear + .39 * length, journal = .28 * r;
  const aft = rear + .091, fore = Math.min(.377, front - .18, rear + .58 * length);
  const heel = rear + .229, toe = fore - .104;
  const outer = Math.min(.74 * width, Math.max(.66 * width, r + .078));
  const inner = Math.min(outer - .042, Math.max(r + .002, .47 * width));
  const thick = outer - inner, cheek = (outer + inner) / 2;
  const rearR = .081 + .158 * r, frontR = rearR + .024;
  const across = [Math.PI / 2, 0, 0];
  function drum(key, x, y, z, radius, depth, n, open = false) {
    add(key, new THREE.CylinderGeometry(radius, radius, depth, n, 1, open),
      [x,y,z], across);
  }

  // The forward trucks are taller. A raked underside rides both axletrees.
  for (const [x, radius] of [[heel,rearR],[toe,frontR]]) {
    const y = radius + .0005;
    drum('iron', x,y,0, .037, 2*width-.008, lite ? 6 : 8);
    if (!lite) box('walnut',x,y,0,.102,.091,2*outer);
    const d = width * .155, z = outer + .005 + d/2;
    for (const s of [-1,1]) {
      drum('walnut',x,y,s*z,radius,d,lite ? 8 : 12);
      if (!lite) {
        // Shrunk-on iron tyre and a projecting nave with a retaining key.
        drum('black',x,y,s*z,radius+.0004,d*.66,12,true);
        drum('oak',x,y,s*(z+d/2+.005),.062,.017,6);
        box('iron',x,y,s*(width-.014),.012,.093,.012,[0,0,.28]);
      }
    }
  }
  const bed = axis - r - .073, high = axis - .006;
  const notch = pin - journal - .074;
  const shoulder = aft + (notch-aft)*.52;
  const profile = new THREE.Shape();
  profile.moveTo(aft,rearR+.019);
  profile.lineTo(fore,frontR+.019);
  profile.lineTo(fore,high-.064);
  profile.lineTo(fore-.044,high);
  profile.lineTo(notch,high);
  profile.lineTo(notch,high-.085);
  if (!lite) {
    profile.lineTo(shoulder+.028,high-.085);
    profile.lineTo(shoulder,high-.112);
    profile.lineTo(shoulder,high-.156);
  }
  profile.lineTo(aft+.04,high-.19);
  profile.lineTo(aft,high-.219);
  profile.closePath();
  // A transverse bed and a sliding elevation quoin carry the breech.
  box('walnut',(aft+fore)/2,bed,0,fore-aft,.067,inner*2+.012);
  if (!lite) {
    const run = (pin-aft)*.6;
    box('oak',aft+run/2,bed+.054,0,run,.05,inner*1.05,[0,0,.034/run]);
    box('iron',aft+.024,bed-.019,0,.039,.099,inner*2);
  }
  const eye = aft+.066, y = high-.237;
  if (!lite) drum('iron',eye,y,0,.018,2*(outer+.046),6);
  for (const side of [-1,1]) {
    const z = side*cheek;
    add('oak',new THREE.ExtrudeGeometry(profile,{depth:thick,bevelEnabled:false}),
      [0,0,side>0 ? inner : -outer]);
    // Capsquares pivot at one end and key down over the barrel trunnion.
    if (lite) {
      box('iron',pin,axis+.008,z,journal*2+.09,.064,thick+.009);
      continue;
    }
    drum('iron',pin,axis,z,journal+.014,thick+.006,10);
    box('black',pin,axis,z,2*journal+.121,.024,thick+.01);
    for (const sign of [-1,1]) {
      const x = pin + sign*(journal+.039);
      box('iron',x,axis-.056,side*(outer+.005),.035,.137,.012);
      drum(sign>0 ? 'iron' : 'brass',x,axis-.094,side*(outer+.015),.015,.016,6);
    }
    // Short, slack train tackle belayed on the cheek. It clears the rear
    // wheel and stays inside the station rather than crossing a gunner's lane.
    const tie = pin-journal-.039;
    const cord = new THREE.CatmullRomCurve3([
      [eye,y,outer+.035],[eye+.054,y-.018,outer+.048],
      [(eye+tie)/2,y+.008,outer+.063],[tie,axis-.094,outer+.02]
    ].map(([x,h,w]) => new THREE.Vector3(x,h,side*w)));
    add('rope',new THREE.TubeGeometry(cord,5,.015,4,false));
  }
}
