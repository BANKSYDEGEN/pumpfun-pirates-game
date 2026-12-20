// The ocean owns the lasting foam ring. The short-lived, airborne part uses
// one instanced draw shared by all crossings, including overlapping splashes.
import * as T from 'three';

function plume(capacity) {
  const g = new T.InstancedBufferGeometry();
  g.setIndex([0, 1, 2, 2, 3, 0]);
  g.setAttribute('position', new T.Float32BufferAttribute([-1,-1,0, 1,-1,0, 1,1,0, -1,1,0], 3));
  g.setAttribute('normal', new T.Float32BufferAttribute([0,1,0, 0,1,0, 0,1,0, 0,1,0], 3));
  for (const key of ['sprayCenter','sprayTrail']) {
    g.setAttribute(key, new T.InstancedBufferAttribute(new Float32Array(capacity * 4), 4).setUsage(T.DynamicDrawUsage));
  }
  // Use the game's actual sun, hemisphere, fog and exposure. Billboards are
  // stretched along projected 3D velocity, so the streaks turn as drops fall.
  const m = new T.MeshLambertMaterial({ transparent:true, depthWrite:false, color:new T.Color(1.12,1.26,1.31) });
  m.onBeforeCompile = s => {
    s.vertexShader = `attribute vec4 sprayCenter, sprayTrail;
      varying vec4 vSpray;
    ` + s.vertexShader.replace('#include <project_vertex>', `
      vec4 mvPosition = modelViewMatrix * vec4(sprayCenter.xyz, 1.);
      vec2 motion = (modelViewMatrix * vec4(sprayTrail.xyz, 0.)).xy;
      float reach = length(motion);
      vec2 dir = reach < 0.00001 ? vec2(0.,1.) : motion / reach;
      float radius = abs(sprayCenter.w);
      mvPosition.xy += vec2(dir.y, -dir.x) * position.x * radius + dir * position.y * (radius + reach);
      gl_Position = projectionMatrix * mvPosition;
      vSpray = vec4(position.xy, sprayTrail.w, step(0., sprayCenter.w));
    `);
    s.fragmentShader = 'varying vec4 vSpray;\n' + s.fragmentShader.replace('#include <color_fragment>', `
      float d = dot(vSpray.xy, vSpray.xy);
      // The froth is broken into small cells in the local plume's frame.
      // Fade this detail out on distant, sub-pixel spray.
      float detail = 1. - smoothstep(.055,.2,fwidth(vSpray.x) + fwidth(vSpray.y));
      if (d >= 1.) discard;
      if (vSpray.w < .5 && detail > 0.) {
        vec2 cell = floor(vSpray.xy * 29.);
        vec3 p = fract(cell.xyx * vec3(.1031,.1030,.0973));
        p += dot(p, p.yzx + 33.33);
        float grain = fract((p.x + p.y) * p.z);
        diffuseColor.a *= 1. + (grain - .5)*1.23*detail;
      }
      diffuseColor.a *= vSpray.z * (1. - smoothstep(0., 1., d * mix(1., d, vSpray.w)));
      diffuseColor.rgb *= .87 + .18 * vSpray.y;
      if (vSpray.w > .5) {
        vec2 glint = vSpray.xy - vec2(-.2,.3);
        float key = 1. - smoothstep(.0, .25, dot(glint,glint));
        diffuseColor.rgb += vec3(.72,.78,.83)*key;
        diffuseColor.a *= .52 + .42 * key + .38*d;
      }
    `);
  };
  const mesh = new T.Mesh(g,m);
  mesh.name = 'breach_spray';
  mesh.frustumCulled = false;
  mesh.visible = false;
  mesh.renderOrder = 3; // after the ocean's depth-writing surface
  return mesh;
}

export function waterSampler(wave, step) {
  if (!step) return wave;
  // The ocean is centered on an integer number of grid cells. Match its two
  // triangles, including negative world coordinates, even on the coarse grid.
  return function surface(x,z,t) {
    const a = Math.floor(x / step) * step, b = Math.floor(z / step) * step;
    const u = (x-a)/step, v = (z-b)/step;
    const h10 = wave(a+step,b,t), h01 = wave(a,b+step,t);
    return u+v < 1 ? wave(a,b,t)*(1-u-v) + h10*u + h01*v
      : wave(a+step,b+step,t)*(u+v-1) + h10*(1-v) + h01*(1-u);
  };
}

export function breachSpray(scene, tier, wave, step = 0) {
  const low = tier === 'low', slots = low ? 2 : 4;
  const spokes = low ? 18 : tier === 'ultra' ? 56 : 38;
  const layers = low ? 4 : 7, drops = low ? 3 : 7;
  const events = [];
  let mesh, next = 0;

  const surface = waterSampler(wave,step);

  function burst(x,z,heading,length,t,landing) {
    if (!(length > 0) || !Number.isFinite(x+z+heading+length+t)) return;
    if (!mesh) {
      mesh = plume(slots * spokes * (layers + drops));
      scene.add(mesh);
    }
    const e = events[next] ??= { jets: Array.from({length:spokes}, () => ({})) };
    next = (next+1) % slots;
    e.t = t;
    const scale = Math.sqrt(Math.min(length, 16)) * (landing ? 1 : .72);
    e.life = .78 * scale;
    e.width = scale*(.86 + scale*.12);
    const dx = Math.sin(heading), dz = Math.cos(heading);
    // Scatter the plume without consuming randomness from the simulation.
    let seed = (t*1e4 + x*163 - z*39) | 0;
    const rand = () => ((seed = (Math.imul(1664525,seed)+1013904223) >>> 0)/4294967296);
    for (let i=0; i<spokes; i++) {
      const j = e.jets[i], a = (i + rand()*.7) * (2*Math.PI / spokes);
      const side = Math.cos(a), fore = Math.sin(a), speed = (.6 + rand()*.8)*scale;
      const r = length*(landing ? .095 : .066)*(.7 + .45*rand());
      j.x = x + r*(dz*side + dx*fore*1.4);
      j.z = z + r*(-dx*side + dz*fore*1.4);
      j.y = surface(j.x,j.z,t);
      const drift = fore*.75 + (landing ? .43 : -.38);
      j.vx = (side*dz + drift*dx)*speed;
      j.vz = (-side*dx + drift*dz)*speed;
      j.vy = (1.22 + rand()*1.13 + .25*Math.abs(side))*scale;
      j.seed = rand();
      j.spray ??= Array.from({length:drops}, () => ({}));
      for (const d of j.spray) {
        const along = .7 + rand();
        d.vx = j.vx*along + (rand()-.5)*scale*.56;
        d.vz = j.vz*along + (rand()-.5)*scale*.56;
        d.vy = j.vy*(.88 + .53*rand());
        d.r = (.005 + .012*rand())*e.width;
      }
    }
  }

  function tick(t,active) {
    if (!mesh) return;
    const g = mesh.geometry, { sprayCenter:pos, sprayTrail:vel } = g.attributes;
    let n = 0;
    for (const e of events) {
      const age = t-e.t;
      if (!active || !(age >= 0 && age < e.life)) { e.t = -Infinity; continue; }
      const fade = Math.min(1, age*36, (1-age/e.life)*3), fall = 4.905*age*age;
      for (const j of e.jets) {
        // The foam foot follows the swell. Faster spray shears away and falls
        // ballistically from its original contact height, independent of waves.
        const x = j.x + .65*j.vx*age, z = j.z + .65*j.vz*age;
        const base = surface(x,z,t);
        const h = j.y + age*j.vy - fall - base;
        if (h > 0) {
          for (let k=0; k<layers; k++) {
            const u = k/layers, r = e.width*(.077 + .063*j.seed)*(1-.60*u);
            const dx = r*((j.seed+k*.682)%1-.5), dz = r*((j.seed*3+k*.387)%1-.5);
            pos.setXYZW(n,x+dx+.35*u*age*j.vx, base+u*h, z+dz+.35*u*age*j.vz,-r);
            vel.setXYZW(n++,j.vx*.028,h/layers*.72,j.vz*.028,fade*Math.min(1,h*8)*(.33-.14*u));
          }
        }

        for (const d of j.spray) {
          const px = j.x + d.vx*age, pz = j.z + d.vz*age, y = j.y + age*d.vy - fall;
          if (y < surface(px,pz,t)-d.r) continue;
          pos.setXYZW(n,px,y,pz,d.r);
          vel.setXYZW(n++,d.vx*.009,(d.vy-9.81*age)*.009,d.vz*.009,fade*.83);
        }
      }
    }
    g.instanceCount = n;
    mesh.visible = n > 0;
    if (n) {
      pos.clearUpdateRanges();
      vel.clearUpdateRanges();
      pos.addUpdateRange(0, n*4);
      vel.addUpdateRange(0, n*4);
      pos.needsUpdate = vel.needsUpdate = true;
    }
  }
  return { burst, tick };
}
