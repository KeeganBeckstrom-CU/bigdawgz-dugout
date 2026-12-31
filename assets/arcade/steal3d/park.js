/* Steal or Stay's ballpark: the derby's big stadium cut down to a low town ballpark at dusk, with dugouts, padded walls,
   trees past the fence and a crowd in ordinary clothes. steal.js hands these to the derby's painter (derby3d/draw.js). */
(function () {
  var TOP = 6.3;   // the last row of seats, in meters
  function swap(src, list) { return list.reduce(function (s, r) { if (s.indexOf(r[0]) < 0) throw new Error('park: ' + r[0].slice(0, 40)); return s.split(r[0]).join(r[1]); }, src); }

  /* ---------- colors and light ---------- */
  var HAZE = ['vec3(.070,.082,.118)+vec3(.055,.050,.042)*exp(-y*.035)', 'vec3(.135,.120,.150)+vec3(.120,.070,.045)*exp(-y*.06)'];
  function shaders(SH) {
    var o = Object.assign({}, SH);
    ['player', 'bat', 'park', 'ground', 'sky', 'fans', 'ball'].forEach(function (k) { o[k] = [SH[k][0], swap(SH[k][1], [HAZE])]; });
    o.park[1] = swap(o.park[1], [
      ['uniform float uTime,uCheer;', 'uniform float uTime,uCheer,uNear;'],
      // the second time round only the bases and the rubber are drawn, sharp
      ['int m=int(vT.z+.5);', 'int m=int(vT.z+.5);if(uNear>.5&&m!=13)discard;bool tall=vW.y>' + TOP.toFixed(1) + '&&(m==2||m==3||m==4||m==12||m==15||m==5&&vW.z>-150.);if(m==4||m==8||m==12||tall||(m==3||m==5)&&length(vW.xz)>190.)discard;'],
      // foul walls: pads in the team's dark color with seams, a cap rail, scuffs along the bottom and the logo now and then
      ['if(vW.y<1.2&&vW.z>-70.)c=mix(uTeam*.35,uGold*.8,step(.9,t.y));', `if(vW.z>-68.){float s=abs(fract(t.x/1.83)-.5)*2.;vec3 pad=mix(uTeam*.30,vec3(.016,.018,.022),.35);float puff=1.-pow(s,6.)*.55;c=pad*puff*(.72+.5*t.y);
            float u=(fract(t.x/14.64)-.5)*14.64;if(abs(u)<.80){vec4 w=texture(uWall,vec2(.25-u*.0485,1.-(.16+t.y*.66)));c=mix(c,w.rgb*w.rgb*.8,smoothstep(.80,.66,abs(u))*step(.06,t.y)*step(t.y,.92));}
            c=mix(c,vec3(.10,.065,.045),smoothstep(.30,.0,t.y)*.5*fbm(vec2(t.x*2.,t.y*5.)));c=mix(c,uGold*.55,step(.955,t.y));}`],
      // rows of folding seats with the aisles between them
      ['mix(uTeam*.42,vec3(.05,.06,.14),step(.5,fract(t.x/61.)))*(.6+.6*hash(floor(vec2(t.x/.55,r))))', 'mix(uTeam*.20,vec3(.030,.034,.040),.45)*(.55+.5*hash(floor(vec2(t.x/.55,r))))'],
      ['vec3(.17,.17,.18),step(fract(t.x/9.35),.09)', 'vec3(.075,.073,.072),step(fract(t.x/9.35),.09)'],
      ['c=vec3(.20,.20,.22)*(.8+.4*fbm(t*1.7));', 'c=vec3(.085,.082,.080)*(.8+.4*fbm(t*1.7));'],
      ['else if(m==11){', `else if(m==20){c=uTeam*.24*(.85+.3*fbm(vW.xz*1.3));if(abs(n.y)<.5)c=mix(uTeam*.55,uGold*.6,step(2.42,vW.y));}
        else if(m==21){c=vec3(.030,.030,.034)*(.6+.8*smoothstep(.0,2.2,2.3-vW.y));em=vec3(.050,.036,.020)*smoothstep(.6,2.2,vW.y);}
        else if(m==22){c=vec3(.15,.155,.16);l*=1.2;}
        else if(m==23){c=vec3(.20,.125,.07)*(.8+.4*fbm(vW.xz*9.));}
        else if(m==24){c=vec3(.10,.10,.105);l*=.8;}
        else if(m==11){`],
    ]);
    // dusk: the sun has just gone down past third base; a line of trees all the way round
    var sky = o.sky[1], a = sky.indexOf('vec3 c=mix('), b = sky.indexOf('c+=uFlash');
    if (a < 0 || b < 0) throw new Error('park: sky');
    o.sky[1] = sky.slice(0, a) + `
        float west=.5+.5*dot(normalize(d.xz+1e-5),normalize(vec2(-.93,-.36)));west*=west;
        vec3 low=mix(vec3(.225,.165,.205),vec3(1.05,.46,.17),west),mid=mix(vec3(.085,.105,.190),vec3(.36,.235,.255),west),top=vec3(.022,.040,.098);
        vec3 c=mix(low,mid,smoothstep(.0,.20,y));c=mix(c,top,smoothstep(.13,.72,y));
        vec2 q=d.xz/(y+.22);float cl=fbm(vec2(q.x*.9+q.y*.35,q.y*2.1-q.x*.5)*1.1+uTime*.004);cl=smoothstep(.46,.78,cl)*smoothstep(.03,.16,y)*smoothstep(.95,.35,y);
        c=mix(c,mix(vec3(.120,.105,.150),vec3(.95,.42,.24),west*smoothstep(.55,.05,y)),cl*.62);
        float an=atan(d.x,-d.z);float tree=.030+.030*fbm(vec2(an*9.,2.))+.016*noise(vec2(an*46.,7.))+.007*noise(vec2(an*170.,3.));
        float in_=smoothstep(tree+.0016,tree-.0016,d.y);vec3 tc=mix(vec3(.012,.020,.016),vec3(.030,.030,.022),west)*(.6+.8*fbm(vec2(an*60.,d.y*160.)));c=mix(c,tc,in_);
        ` + sky.slice(b);
    // the crowd stands in the shade of the lights, and mostly sits
    o.fans = [swap(o.fans[0], [['float up=step(1.06-ex,aR);', 'float up=step(1.10-ex*.75,aR);'], ['*.30*ex', '*.16*ex'], ['vL=.62+.38*fract(aR*17.);', 'vL=(.30+.34*fract(aR*17.))*mix(.62,1.,smoothstep(.0,.55,aP.y));']]),
      swap(o.fans[1], [['c=mix(c,c*vec3(.86,.94,1.12),.5);', 'c=mix(vec3(dot(c,vec3(.3,.59,.11))),c,.72)*vec3(1.04,.97,.94);'], ['c+=fl*vec3(5.,5.2,6.);', '']])];
    // turf like a real infield: deeper green, clear mowing, less fuzz; dirt that has been played on; a mound that looks raised
    o.ground = [SH.ground[0], swap(o.ground[1], [
      // near turf is only painted sharp and far turf only soft, so a phone never paints the same grass twice
      ['float D=distance(uEye,vW);float a=', 'float D=distance(uEye,vW);if(uNear>0.&&D>uNear||uNear<0.&&D<-uNear*.42)discard;float a='],
      ['float pk=clamp(fw*11.,0.,1.);', `g=mix(g,vec3(dot(g,vec3(.3,.6,.1))/.63)*vec3(.44,.80,.27),.45);g*=mix(1.10,.80,mow)*vec3(.94,.90,.86);g*=.90+.22*fbm(p*.11+3.);float worn=smoothstep(.62,.80,fbm(p*.7+21.))*.28;g=mix(g,vec3(.085,.085,.036),worn);
        float pk=clamp(fw*11.,0.,1.);`],
      ['vec3(.34,.24,.17),peb*.55', 'vec3(.25,.165,.112),peb*.34'],
      ['float blade=clamp(lum*.5,0.,1.);', 'lum=mix(lum,1.,.34);float blade=clamp(lum*.5,0.,1.);'],
      ['float peb=', `dc*=vec3(.96,.93,.92);float dry=fbm(p*.42+11.);dc=mix(dc*.74,dc*1.12,smoothstep(.30,.68,dry));
        float drag=sin((dm+fbm(p*.8)*.7)*17.)*.5+.5;dc*=mix(1.,.90+.12*drag,clamp(1.-fw*9.,0.,1.)*step(3.,dm)*step(4.2,dh));
        float cleat=smoothstep(.70,.86,noise(p*19.))*smoothstep(.45,.65,fbm(p*1.1+5.));dc*=1.-.26*cleat*(1.-pk);
        float hump=IN(dm,2.9);vec2 up_=(p-vec2(0.,-15.24))/max(dm,.3);dc*=1.+hump*smoothstep(.35,1.6,dm)*(.17*dot(up_,normalize(vec2(-.62,.50))));dc=mix(dc,vec3(.145,.082,.052),IN(dm,.55)*.45);
        float peb=`],
      ['dc=mix(dc,dc*vec3(.82,.78,.76),track);vec3 c=mix(g,dc,dirt);', `dc=mix(dc,dc*vec3(.80,.77,.76),track);
        float lip=dirt*(1.-dirt)*4.;vec3 c=mix(g,dc,dirt);c*=1.-.30*lip;float shade_=smoothstep(.0,.6,dirt)*smoothstep(1.,.75,dirt);c*=1.-.12*shade_;`],
    ])];
    // a lighter blur than the derby's walk-up, for a phone to do every frame
    o.back = [SH.back[0], swap(SH.back[1], [['i<34', 'i<13'], ['/34.', '/13.']])];
    // the film: a little warmer in the lights, a little cooler in the shadows, and nothing neon
    o.post = [SH.post[0], swap(SH.post[1], [['c,.96);', 'c,.90);'], ['c*c*(3.-2.*c),.30)', 'c*c*(3.-2.*c),.24)'], ['c+=vec3(-.006,.0,.010)*(1.-c);', 'c=mix(c*vec3(.97,.99,1.05),c*vec3(1.025,1.0,.955),smoothstep(.12,.72,dot(c,vec3(.33))));']])];
    return o;
  }

  /* ---------- what stands on the field ---------- */
  function build(v, ix, mesh) {
    // a box: its middle, half sizes, bottom and top, which way it points, what it is made of
    function box(x, z, w, d, y0, y1, c, s, m) {
      function pt(a, y, b) { return [x + a * c + b * s, y, z - a * s + b * c]; }
      [[[-w, y0, d], [w, y0, d], [w, y1, d], [-w, y1, d], 0, 1], [[w, y0, -d], [-w, y0, -d], [-w, y1, -d], [w, y1, -d], 0, -1], [[w, y0, d], [w, y0, -d], [w, y1, -d], [w, y1, d], 1, 0], [[-w, y0, -d], [-w, y0, d], [-w, y1, d], [-w, y1, -d], -1, 0], [[-w, y1, d], [w, y1, d], [w, y1, -d], [-w, y1, -d], 0, 0, 1], [[-w, y0, -d], [w, y0, -d], [w, y0, d], [-w, y0, d], 0, 0, -1]].forEach(function (f) {
        var at = v.length / 9, n = f[6] ? [0, f[6], 0] : [f[4] * c + f[5] * s, 0, -f[4] * s + f[5] * c]; for (var a = 0; a < 4; a++) { v.push.apply(v, pt.apply(null, f[a])); v.push(n[0], n[1], n[2], 0, 0, m); } ix.push(at, at + 1, at + 2, at, at + 2, at + 3);
      });
    }
    var sit = [];
    // third base side, then first: along the wall, open toward the field (-b)
    [[-22.6, -3.3, .582, -.813], [22.6, -3.3, .582, .813]].forEach(function (g, side) {
      var c = g[2], s = g[3], W = 7.6, D = 2.5; function on(a, b) { return [g[0] + a * c + b * s, g[1] - a * s + b * c]; }
      function put(a, b, w, d, y0, y1, m) { var p = on(a, b); box(p[0], p[1], w, d, y0, y1, c, s, m); }
      put(0, -.10, W, .06, 0, 2.3, 21); put(0, -D / 2 - .1, W + .25, D / 2 + .15, 2.3, 2.52, 20);           // back wall, roof
      put(-W, -D / 2, .08, D / 2, 0, 2.3, 24); put(W, -D / 2, .08, D / 2, 0, 2.3, 24);                      // ends
      put(0, -.62, W - .5, .20, .40, .46, 23); for (var i = -3; i <= 3; i++) put(i * 2.2, -.62, .04, .16, 0, .40, 22); // bench
      [.52, 1.02].forEach(function (y) { put(0, -D, W, .025, y, y + .05, 22); }); for (i = -5; i <= 5; i++) put(i * 1.52, -D, .025, .025, 0, i % 5 ? 1.07 : 2.3, 22); // rail and posts
      for (i = 0; i < 8; i++) { if ((i * 5 + side) % 7 === 2) continue; var p = on(-5.9 + i * 1.62 + (i * 37 % 10) * .05, -.95); sit.push([p[0], .72, p[1], Math.atan2(-s, -c), .11 + .083 * i + side * .031]); }
    });
    // a steel pole under every bank of lights
    var L = mesh.lamps, banks = []; for (var q = 0; q < L.length; q += 3) { var near = banks.filter(function (b) { return Math.hypot(b.x / b.n - L[q], b.z / b.n - L[q + 2]) < 14; })[0]; if (!near) banks.push(near = { x: 0, z: 0, n: 0, y: 0 }); near.x += L[q]; near.z += L[q + 2]; near.n++; near.y = Math.max(near.y, L[q + 1]); }
    banks.forEach(function (b) { var x = b.x / b.n, z = b.z / b.n, r = Math.hypot(x, z + 40) || 1; box(x + x / r * .9, z + (z + 40) / r * .9, .42, .42, 0, b.y, 1, 0, 24); });
    // only the seats we kept, about two in three taken, in clumps the way families sit
    var F = mesh.fans, keep = [], n = mesh.fanCount; function h(i) { var x = Math.sin(i * 127.1) * 43758.5453; return x - Math.floor(x); }
    for (var i = 0; i < n; i++) { var k = i * 5; if (F[k + 1] > TOP - .5) continue; var clump = .5 + .5 * Math.sin(F[k] * .9 + F[k + 1] * 1.7) * Math.sin(F[k + 2] * .8 - F[k + 1]); if (h(i) * .75 + clump * .25 > .62) continue; keep.push([F[k], F[k + 1], F[k + 2], F[k + 3], F[k + 4]]); }
    keep = sit.concat(keep); var out = new Float32Array(keep.length * 5); keep.forEach(function (r, i) { out.set(r, i * 5); });
    return { fans: out, fanCount: keep.length };
  }

  /* what people wear to a game: mostly whatever was clean, with some team shirts */
  function wardrobe(look) { return { tops: [look.tp, '#c9c5ba', '#2b3242', '#5d6673', look.tp, '#1f2228', '#8b8478', '#3f4d63', '#d8d6d0', look.tp, '#6a4a3c', '#46505a', '#b9bcc2', look.ta, '#2e3b33', '#77808c'], caps: [look.tp, '#23262e'] }; }
  window.S3Park = { shaders: shaders, build: build, wardrobe: wardrobe };
})();
