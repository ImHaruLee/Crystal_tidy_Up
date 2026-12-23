# Crystal catalogue v2 (supersedes the 16-gem list)
64 species, RAW natural specimens (not cut, not polished). 16 price tiers (0..15), 4 species per tier. The shop shows one cubby per tier
(stage 0: tiers 0-3, stage 1: 0-6, stage 2: 0-9, stage 3: 0-12, stage 4: 0-15). When a cubby sells out, a different species of the SAME tier moves in with the next crate.

## habit (integer) -> C++ geometry, true crystal habits
0 cluster: 4-7 quartz points of different size fanning out of a rough rock base (matrix)
1 point: one hexagonal quartz point, uneven 6-face tip, rough broken/rocky foot
2 double: doubly-terminated stubby quartz (Herkimer style), 1-2 small companions
3 chunk: massive rough, conchoidal/irregular fracture faces, edges slightly worn
4 botryoidal: merged grape-like bumps on a rough rock back
5 cubes: 2-5 intergrown cubes of different size (fluorite, pyrite, halite)
6 octa: octahedron, slightly stepped, with a small intergrown one, on a bit of matrix
7 dodeca: 1-3 rhombic dodecahedra embedded in rough matrix
8 hexprism: long hexagonal prism(s), flat ends with small bevels, partially in matrix
9 hexplate: thick tabular hexagonal plates, 2-4 intersecting (vanadinite, corundum)
10 barrel: steep hexagonal bipyramid / barrel, tapered, rough
11 striated: rounded-triangular tourmaline prism(s) with lengthwise striations, on matrix; detail via many-sided prism with alternating ridges
12 blades: 5-8 flat elongated blades, sub-parallel / fanning (kyanite, barite, celestine, stibnite)
13 rosette: petals of curved lens-shaped plates (desert rose)
14 spray: 14-24 thin needles radiating in a hemisphere from a small base (scolecite, natrolite...)
15 rhomb: 1-3 rhombohedra (skewed cubes) intergrown (calcite, rhodochrosite)
16 nodule: rounded rough nodule broken open: rough rind (matrix) and one flat-ish broken face showing the inside (agate, opal, turquoise)
17 dogtooth: 4-7 steep scalenohedra (sharp 6-face spikes) on matrix (calcite)
18 hopper: stair-stepped square spiral/hopper terraces (bismuth, halite)
19 twin: penetration twin: two prisms crossing at 60 or 90 degrees (staurolite), or fishtail
20 book: stack of thin hexagonal mica sheets, slightly fanned (lepidolite, fuchsite, muscovite)
21 cleave: slab-like cleavage block with stepped parallel ledges (feldspars: labradorite, moonstone, amazonite; selenite slab)
22 fibrous: satin bar/log of parallel fibres, broken ends (selenite log, tiger's eye, ulexite)
23 drusy: a rough rock plate whose top is covered with 20-30 tiny crystal points

## mat (surface optics for the shader)
0 clear (transparent, refracting) 1 milky (translucent, glows inside) 2 stone (opaque, waxy) 3 metal (pyrite, bismuth, hematite) 4 satin (silky moving band) 5 flash (inner coloured sheen: moonstone, labradorite) 6 opal (play of colour)
## pat (pattern)
0 none 1 bands (agate/onyx/rhodochrosite) 2 eyes (concentric rings: malachite) 3 veins (dark matrix veins: turquoise, howlite, rhodonite) 4 specks (glittering/pyrite flecks: lapis, aventurine, sunstone)
5 tip (colour deepens to the tip, base pale: amethyst, citrine) 6 melon (pink core, green rind) 7 needles (rutile/tourmaline needles inside) 8 moss (green/brown dendrites inside) 9 phantom (ghost layers inside) 10 patch (two-colour blotches: ametrine, sodalite, bicolour) 11 iris (rainbow film: bismuth, aura, peacock ore)
