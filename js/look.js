// Shared visual profile system (CityLookProfile): one data-driven configuration block per city
// driving materials, facades, roofs, streets, vegetation, atmosphere, traffic and signatures.

export const LOD = { NEAR: 80, MID: 250 };

export const DEFAULT_LOOK = {
  id: 'default',
  palette: {
    wallA: '#c7c2b8', wallB: '#dfd9ce', stone: '#c2bdb4', trim: '#ebe6dc',
    glass: '#3b5873', roofFlat: '#8a8985', roofTile: '#a85232', roofZinc: '#6f7c8a',
    pavement: '#ada99e', road: '#45474f', marking: '#e0dfd0',
    water: ['#27445a', '#3a5c6b'],
  },
  facade: {
    glassBias: 0.25, cornice: 1.0, bandAccent: 0.85, weathering: 0.14,
    wetness: 0.15, reflectivity: 1.0, emissive: 0.35, hueSpread: 0.08, awning: '#9e322a',
  },
  roof: { chimney: 0.2, antenna: 0.35, dormer: 0.1, tank: 0.1, ac: 0.45, solar: 0.15, parapet: 0.9 },
  street: {
    curb: 0.75, cobble: 0.0, crossing: 'zebra', lamp: 1.0, sign: 0.8,
    bench: 0.7, bin: 0.75, bollard: 0.65, cable: 0.0, lampSpacing: 32, propSpacing: 38,
  },
  vegetation: {
    foliageA: '#3d6b2e', foliageB: '#75993d', bark: '#735438',
    density: 1.0, palm: 0.0, bloom: 0.0,
  },
  atmosphere: {
    mood: 'shibuyaNeon', fogStart: 1.0, fogRange: 1.0, hazeWarmth: 0.12,
    cloudCover: 0.54, contrast: 1.0, wetGround: 0.15, depthDensity: 0.00022, depthTint: '#9eb8d6',
  },
  traffic: {
    left: false, spacing: 28,
    mix: { car: 0.45, suv: 0.22, van: 0.16, taxi: 0.10, bus: 0.07 },
    taxi: ['#e2b23c'], bus: ['#e8e4d8'], hulls: ['#2f5ea8', '#8e2a2e'],
    pedestrianScale: 1.0, boatMax: 6,
  },
  signature: { key: 'generic', features: [] },
};

export const CITY_PROFILES = {
  tokyo: {
    id: 'tokyo',
    palette: {
      wallA: '#b8c0c4', wallB: '#d9d8d2', stone: '#c2c0b8', trim: '#2b323a',
      glass: '#255e6e', roofFlat: '#8c8e8a', roofTile: '#4d545e', roofZinc: '#5f6b75',
      pavement: '#a8a6a0', road: '#3a3d45', marking: '#eaeae2',
      water: ['#27445a', '#3a5c6b'],
    },
    facade: {
      glassBias: 0.45, cornice: 0.75, bandAccent: 0.7, weathering: 0.12,
      wetness: 0.55, reflectivity: 1.35, emissive: 0.75, hueSpread: 0.10, awning: '#d63b2f',
    },
    roof: { chimney: 0.05, antenna: 0.75, dormer: 0.0, tank: 0.15, ac: 0.90, solar: 0.25, parapet: 1.1 },
    street: {
      curb: 0.55, cobble: 0.0, crossing: 'scramble', lamp: 1.0, sign: 1.0,
      bench: 0.35, bin: 0.45, bollard: 0.95, cable: 0.85, lampSpacing: 28, propSpacing: 34,
    },
    vegetation: {
      foliageA: '#3b6d2e', foliageB: '#d9b528', bark: '#68513c',
      density: 0.85, palm: 0.0, bloom: 0.05,
    },
    atmosphere: {
      mood: 'shibuyaNeon', fogStart: 0.95, fogRange: 0.95, hazeWarmth: 0.14,
      cloudCover: 0.56, contrast: 1.12, wetGround: 0.55, depthDensity: 0.00026, depthTint: '#8eb2db',
    },
    traffic: {
      left: true, spacing: 30,
      mix: { car: 0.38, suv: 0.18, van: 0.22, taxi: 0.17, bus: 0.05 },
      taxi: ['#17213f', '#17213f', '#101216', '#e2b23c'], bus: ['#e8e4d8', '#5a9a6e'],
      hulls: ['#3a7bd5', '#c4162a'], pedestrianScale: 1.15, boatMax: 6,
      // where a crowd belongs: its size and how far around the place it spreads (traffic.js)
      crowds: [
        { match: 'station|hachiko', people: 140, reach: 65 },
        { match: 'center-gai|takeshita|nakamise|ameya|otome|omoide|shopping street|kabukicho', people: 170, reach: 65 },
        { match: 'kaminarimon|senso-ji|scramble square|109|gundam|yodobashi|animate', people: 100, reach: 60 },
      ],
    },
    signature: { key: 'shibuya-neon', features: ['vertical-signs', 'led-screens', 'ac-units', 'cables', 'wet-sheen'] },
  },

  paris: {
    id: 'paris',
    palette: {
      wallA: '#ded4bc', wallB: '#ede5d2', stone: '#d6cbb0', trim: '#f2ece0',
      glass: '#344759', roofFlat: '#96948c', roofTile: '#96543c', roofZinc: '#6f8094',
      pavement: '#b8b09e', road: '#464850', marking: '#e3dfd2',
      water: ['#35503f', '#4a6252'],
    },
    facade: {
      glassBias: 0.12, cornice: 1.35, bandAccent: 1.25, weathering: 0.16,
      wetness: 0.18, reflectivity: 0.9, emissive: 0.30, hueSpread: 0.05, awning: '#6e1e26',
    },
    roof: { chimney: 0.95, antenna: 0.15, dormer: 0.85, tank: 0.0, ac: 0.10, solar: 0.05, parapet: 0.7 },
    street: {
      curb: 0.85, cobble: 0.65, crossing: 'zebra', lamp: 1.0, sign: 0.75,
      bench: 0.95, bin: 0.85, bollard: 0.90, cable: 0.0, lampSpacing: 30, propSpacing: 36,
    },
    vegetation: {
      foliageA: '#436e30', foliageB: '#7a9e42', bark: '#6f5944',
      density: 1.0, palm: 0.0, bloom: 0.10,
    },
    atmosphere: {
      mood: 'parisianCore', fogStart: 0.90, fogRange: 1.05, hazeWarmth: 0.22,
      cloudCover: 0.50, contrast: 0.96, wetGround: 0.15, depthDensity: 0.00028, depthTint: '#e3c49d',
    },
    traffic: {
      left: false, spacing: 30,
      mix: { car: 0.56, suv: 0.22, van: 0.12, taxi: 0.04, bus: 0.06 },
      taxi: ['#17181c'], bus: ['#8fc3a8', '#e9eaec'],
      hulls: ['#1f3a6e', '#8e2a2e', '#2e5d46'], pedestrianScale: 1.05, boatMax: 6,
    },
    signature: { key: 'marais-stone', features: ['limestone', 'wrought-iron', 'mansard-zinc', 'chimneys', 'cobbles'] },
  },

  newyork: {
    id: 'newyork',
    palette: {
      wallA: '#994e3c', wallB: '#c9bba8', stone: '#b3a38f', trim: '#2b2d32',
      glass: '#335370', roofFlat: '#57524c', roofTile: '#7a3e2e', roofZinc: '#616870',
      pavement: '#a29e96', road: '#3d3f47', marking: '#e6be32',
      water: ['#23394f', '#3a5466'],
    },
    facade: {
      glassBias: 0.55, cornice: 1.15, bandAccent: 1.0, weathering: 0.22,
      wetness: 0.25, reflectivity: 1.45, emissive: 0.55, hueSpread: 0.12, awning: '#263a52',
    },
    roof: { chimney: 0.30, antenna: 0.85, dormer: 0.0, tank: 0.80, ac: 0.75, solar: 0.15, parapet: 1.25 },
    street: {
      curb: 0.90, cobble: 0.0, crossing: 'zebra', lamp: 1.0, sign: 0.95,
      bench: 0.55, bin: 0.95, bollard: 0.80, cable: 0.0, lampSpacing: 28, propSpacing: 34,
    },
    vegetation: {
      foliageA: '#39632b', foliageB: '#6a8e36', bark: '#5f4934',
      density: 0.9, palm: 0.0, bloom: 0.0,
    },
    atmosphere: {
      mood: 'nycDusk', fogStart: 0.92, fogRange: 1.0, hazeWarmth: 0.18, fill: 0.45,
      cloudCover: 0.54, contrast: 1.10, wetGround: 0.22, depthDensity: 0.00024, depthTint: '#c9b3a3',
    },
    traffic: {
      left: false, spacing: 21,
      mix: { car: 0.24, suv: 0.24, taxi: 0.32, van: 0.14, bus: 0.06 },
      taxi: ['#f5c211'], bus: ['#eef1f5', '#2f5ea8'],
      hulls: ['#f08a24', '#f08a24', '#2f5ea8'], pedestrianScale: 1.15, boatMax: 6,
      crowds: [
        { match: 'grand central|rockefeller|charging bull|brooklyn bridge|world trade|memorial|empire state|st patrick', people: 130, reach: 65 },
      ],
    },
    signature: { key: 'manhattan-vertical', features: ['setbacks', 'fire-escapes', 'water-tanks', 'yellow-cabs', 'steam'] },
  },

  london: {
    id: 'london',
    palette: {
      wallA: '#96543d', wallB: '#d1c7b2', stone: '#c4baa4', trim: '#e6e0d2',
      glass: '#334857', roofFlat: '#6e7278', roofTile: '#7a3d2c', roofZinc: '#59606b',
      pavement: '#aba69a', road: '#40434b', marking: '#edd651',
      water: ['#4d4c3f', '#5d5946'],
    },
    facade: {
      glassBias: 0.20, cornice: 1.15, bandAccent: 1.05, weathering: 0.20,
      wetness: 0.40, reflectivity: 1.10, emissive: 0.32, hueSpread: 0.08, awning: '#1f4434',
    },
    roof: { chimney: 0.90, antenna: 0.25, dormer: 0.30, tank: 0.05, ac: 0.20, solar: 0.10, parapet: 0.85 },
    street: {
      curb: 0.85, cobble: 0.15, crossing: 'double-yellow', lamp: 1.0, sign: 0.90,
      bench: 0.80, bin: 0.85, bollard: 0.95, cable: 0.0, lampSpacing: 30, propSpacing: 36,
    },
    vegetation: {
      foliageA: '#325d27', foliageB: '#5a8732', bark: '#5a4a3a',
      density: 1.05, palm: 0.0, bloom: 0.05,
    },
    atmosphere: {
      mood: 'londonSilver', fogStart: 0.85, fogRange: 0.90, hazeWarmth: 0.08,
      cloudCover: 0.44, contrast: 0.94, wetGround: 0.42, depthDensity: 0.00034, depthTint: '#b4c0cc',
    },
    traffic: {
      left: true, spacing: 30,
      mix: { car: 0.38, suv: 0.18, taxi: 0.14, van: 0.17, decker: 0.13 },
      taxi: ['#101114'], bus: ['#c4162a'],
      hulls: ['#c4162a', '#1f3a6e'], pedestrianScale: 1.0, boatMax: 6,
      crowds: [
        { match: 'market|cathedral|tower of london|trafalgar|abbey|buckingham|elizabeth tower|monument|palace of westminster', people: 110, reach: 65 },
      ],
    },
    signature: { key: 'westminster-brick', features: ['portland-stone', 'chimneys', 'double-yellow', 'red-bus', 'overcast'] },
  },

  denpasar: {
    id: 'denpasar',
    palette: {
      wallA: '#b88962', wallB: '#dcc5a1', stone: '#857869', trim: '#d6a13e',
      glass: '#4d3624', roofFlat: '#b5946e', roofTile: '#bf5a30', roofZinc: '#6e5038',
      pavement: '#9e8057', road: '#5c5652', marking: '#d9cfb8',
      water: ['#0b5480', '#57bdb4'],
    },
    facade: {
      glassBias: 0.04, cornice: 0.80, bandAccent: 0.70, weathering: 0.18,
      wetness: 0.12, reflectivity: 0.65, emissive: 0.18, hueSpread: 0.10, awning: '#c95c34',
    },
    roof: { chimney: 0.0, antenna: 0.05, dormer: 0.0, tank: 0.05, ac: 0.08, solar: 0.20, parapet: 0.2 },
    street: {
      curb: 0.20, cobble: 0.20, crossing: 'none', lamp: 0.55, sign: 0.40,
      bench: 0.35, bin: 0.25, bollard: 0.25, cable: 0.70, lampSpacing: 42, propSpacing: 28,
    },
    vegetation: {
      foliageA: '#36782d', foliageB: '#7aa838', bark: '#6e543a',
      density: 1.30, palm: 0.75, bloom: 0.45,
    },
    atmosphere: {
      mood: 'beachResort', fogStart: 1.05, fogRange: 1.15, hazeWarmth: 0.24,
      cloudCover: 0.60, contrast: 1.02, wetGround: 0.10, depthDensity: 0.00030, depthTint: '#cde2c8',
    },
    traffic: {
      left: true, spacing: 22,
      mix: { scooter: 0.66, car: 0.12, suv: 0.14, van: 0.07, taxi: 0.01 },
      taxi: ['#1f6fd1'], bus: ['#e9eaec'],
      hulls: ['#d8362a', '#1f6fd1', '#f2b32a', '#2e8b57', '#f2f3f5'], pedestrianScale: 0.85, boatMax: 14,
    },
    signature: { key: 'canggu-tropical', features: ['compounds', 'thatch-terracotta', 'paddies', 'scooters', 'palms'] },
  },

  // Korea. Streets are crowded with vertical signboards and overhead wires, flat roofs are painted green,
  // buses are coloured by route (blue trunk, green feeder, red express, yellow circular) and the haze is the fine dust.
  seoul: {
    id: 'seoul',
    palette: {
      wallA: '#c8c2b6', wallB: '#e0dbd0', stone: '#bcb7ad', trim: '#3a4046',
      glass: '#2d5a78', roofFlat: '#6f8d7c', roofTile: '#4c5056', roofZinc: '#66727e',
      pavement: '#aaa79f', road: '#3e4148', marking: '#e8e6da',
      water: ['#2d4a5a', '#44666e'],
    },
    facade: {
      glassBias: 0.40, cornice: 0.70, bandAccent: 0.75, weathering: 0.16,
      wetness: 0.30, reflectivity: 1.25, emissive: 0.70, hueSpread: 0.11, awning: '#d8392f',
    },
    roof: { chimney: 0.0, antenna: 0.55, dormer: 0.0, tank: 0.40, ac: 0.85, solar: 0.15, parapet: 1.0 },
    street: {
      curb: 0.80, cobble: 0.0, crossing: 'zebra', lamp: 1.0, sign: 1.0,
      bench: 0.45, bin: 0.55, bollard: 0.95, cable: 0.55, lampSpacing: 28, propSpacing: 34,
    },
    vegetation: {
      foliageA: '#3e6a31', foliageB: '#8fa63a', bark: '#6a5340',
      density: 0.90, palm: 0.0, bloom: 0.08,
    },
    atmosphere: {
      mood: 'skyscraperCorridor', fogStart: 0.90, fogRange: 0.95, hazeWarmth: 0.20,
      cloudCover: 0.48, contrast: 1.04, wetGround: 0.22, depthDensity: 0.00031, depthTint: '#c3cad2',
    },
    traffic: {
      left: false, spacing: 24,
      mix: { car: 0.37, suv: 0.21, van: 0.12, taxi: 0.17, bus: 0.13 },
      taxi: ['#f1f1ef', '#f1f1ef', '#d8dbde', '#e8832a', '#e8832a', '#14161a'],
      bus: ['#2563c4', '#2563c4', '#2563c4', '#2f9e4f', '#2f9e4f', '#2f9e4f', '#d12f2a', '#f0c419'],
      hulls: ['#f2f3f5', '#2f5ea8'], pedestrianScale: 1.15, boatMax: 6,
    },
    signature: { key: 'seoul-signboards-ginkgo', features: ['vertical-signs', 'green-roofs', 'ginkgo', 'overhead-cables', 'fine-dust-haze'] },
  },

  busan: {
    id: 'busan',
    palette: {
      wallA: '#c6c4bc', wallB: '#e0ddd4', stone: '#b9b7af', trim: '#3a4248',
      glass: '#2a6283', roofFlat: '#6e8f80', roofTile: '#4c5258', roofZinc: '#66747f',
      pavement: '#aeada5', road: '#3f434a', marking: '#e8e6da',
      water: ['#12506e', '#3f9aa6'],
    },
    facade: {
      glassBias: 0.42, cornice: 0.70, bandAccent: 0.75, weathering: 0.20,
      wetness: 0.26, reflectivity: 1.30, emissive: 0.62, hueSpread: 0.11, awning: '#1f6fd1',
    },
    roof: { chimney: 0.0, antenna: 0.50, dormer: 0.0, tank: 0.45, ac: 0.80, solar: 0.20, parapet: 1.0 },
    street: {
      curb: 0.75, cobble: 0.0, crossing: 'zebra', lamp: 1.0, sign: 0.95,
      bench: 0.50, bin: 0.55, bollard: 0.90, cable: 0.55, lampSpacing: 30, propSpacing: 34,
    },
    vegetation: {
      foliageA: '#3a6a34', foliageB: '#86a43c', bark: '#6a5340',
      density: 0.85, palm: 0.10, bloom: 0.05,
    },
    atmosphere: {
      mood: 'skyscraperCorridor', fogStart: 0.98, fogRange: 1.05, hazeWarmth: 0.12,
      cloudCover: 0.50, contrast: 1.06, wetGround: 0.18, depthDensity: 0.00026, depthTint: '#b6cfe2',
    },
    traffic: {
      left: false, spacing: 26,
      mix: { car: 0.40, suv: 0.22, van: 0.12, taxi: 0.14, bus: 0.12 },
      taxi: ['#f1f1ef', '#f1f1ef', '#d8dbde', '#d8dbde', '#14161a', '#e8832a'],
      bus: ['#2563c4', '#2563c4', '#2563c4', '#d12f2a', '#e9eaec'],
      hulls: ['#f2f3f5', '#2f5ea8', '#d8362a', '#1f8f6a'], pedestrianScale: 1.05, boatMax: 10,
    },
    signature: { key: 'busan-harbour-hillside', features: ['vertical-signs', 'green-roofs', 'sea-haze', 'overhead-cables', 'bridges'] },
  },
};

export const DISTRICT_OVERRIDES = {
  Shibuya: {
    palette: { glass: '#1f5c6e', trim: '#1d242c', road: '#2b2f38', pavement: '#8d9096' },
    facade: { wetness: 0.88, reflectivity: 1.65, emissive: 1.0, weathering: 0.10, awning: '#e0362a' },
    atmosphere: {
      moodOverride: {
        zenith: '#27488a', horizon: '#9bb8db', bounce: '#6d696d', sun: '#ffe3bf',
        elevation: 28, azimuth: 236, land: '#767980',
      },
      fogStart: 0.88, fogRange: 0.90, hazeWarmth: 0.16, cloudCover: 0.54, contrast: 1.18, wetGround: 0.88,
      depthDensity: 0.00028, depthTint: '#8cb0db',
    },
    signature: {
      key: 'shibuya-rain-neon',
      skyRelief: 0.0,
      neonRain: 1.0,
      heroLandmark: { idx: 0, bearing: -0.65 },
      props: { lantern: 180, awning: 120 },
    },
  },

  LeMarais: {
    roof: { clutter: 1 },
    palette: {
      wallA: '#e5dac0', wallB: '#f2ead6', stone: '#dfd3b6', trim: '#f4efe4',
      roofZinc: '#6a7d91', pavement: '#bfb6a2',
    },
    facade: { cornice: 1.45, bandAccent: 1.35, weathering: 0.15, wetness: 0.14, awning: '#6e1d26', emissive: 0.40 },
    atmosphere: {
      moodOverride: {
        zenith: '#4e73b0', horizon: '#f2ba82', bounce: '#8f7258', sun: '#ffc778',
        elevation: 18, azimuth: 254, land: '#ad9c80',
      },
      fogStart: 0.86, fogRange: 1.0, hazeWarmth: 0.36, cloudCover: 0.52, contrast: 0.98, wetGround: 0.12,
      depthDensity: 0.00032, depthTint: '#ebc294',
    },
    street: { cobble: 0.85, curb: 0.90, bench: 1.0 },
    signature: {
      key: 'marais-golden-hour',
      skyRelief: 1.0,
      neonRain: 0.0,
      props: { terrace: 130, awning: 140 },
    },
  },

  LowerManhattan: {
    palette: { wallA: '#994735', wallB: '#cbbca8', glass: '#2c5378', road: '#363942' },
    facade: { glassBias: 0.62, reflectivity: 1.65, weathering: 0.25, wetness: 0.28, cornice: 1.25, emissive: 0.62 },
    atmosphere: {
      moodOverride: {
        zenith: '#395596', horizon: '#d8b8a2', bounce: '#6a5d54', sun: '#ffd49e',
        elevation: 23, azimuth: 252, land: '#6c6a69',
      },
      fogStart: 0.90, fogRange: 0.98, hazeWarmth: 0.22, cloudCover: 0.54, contrast: 1.15, wetGround: 0.25,
      depthDensity: 0.00025, depthTint: '#cfb4a0',
    },
    traffic: { spacing: 18, mix: { car: 0.20, suv: 0.20, taxi: 0.42, van: 0.12, bus: 0.06 } },
    signature: {
      key: 'manhattan-steam-taxis',
      skyRelief: 2.0,
      neonRain: 0.0,
      props: { steam: 110, scaffold: 55 },
    },
  },

  Westminster: {
    palette: {
      wallA: '#924f38', wallB: '#d4cab4', stone: '#c9bfa8', roofZinc: '#535b66',
      pavement: '#a4a096', road: '#3b3e46', marking: '#efd74f',
    },
    facade: { weathering: 0.22, wetness: 0.58, reflectivity: 1.25, cornice: 1.20, awning: '#1f4434' },
    atmosphere: {
      moodOverride: {
        zenith: '#62738c', horizon: '#bcc5cf', bounce: '#696760', sun: '#ebe8e0',
        elevation: 27, azimuth: 214, land: '#8a887d',
      },
      fogStart: 0.78, fogRange: 0.85, hazeWarmth: 0.06, cloudCover: 0.33, contrast: 0.94, wetGround: 0.55,
      depthDensity: 0.00038, depthTint: '#b4c0cc',
    },
    traffic: { spacing: 26, mix: { car: 0.34, suv: 0.16, taxi: 0.15, van: 0.16, decker: 0.19 } },
    signature: {
      key: 'westminster-overcast-buses',
      skyRelief: 3.0,
      neonRain: 0.15,
      props: { flag: 90, awning: 60 },
    },
  },

  Canggu: {
    palette: {
      wallA: '#bf8e66', wallB: '#e0c9a5', stone: '#877a6a', trim: '#dfa73c',
      roofTile: '#c4592d', road: '#57524e',
    },
    atmosphere: {
      moodOverride: {
        zenith: '#2c7ad9', horizon: '#d8e8d4', bounce: '#8e8d56', sun: '#fff0c8',
        elevation: 44, azimuth: 205, land: '#869255',
      },
      fogStart: 1.0, fogRange: 1.12, hazeWarmth: 0.26, cloudCover: 0.58, contrast: 1.04, wetGround: 0.12,
      depthDensity: 0.00032, depthTint: '#d0e4c8',
    },
    traffic: { spacing: 19, mix: { scooter: 0.72, car: 0.10, suv: 0.11, van: 0.06, taxi: 0.01 } },
    signature: {
      key: 'canggu-paddies-scooters',
      skyRelief: 4.0,
      neonRain: 0.0,
      openOnTemple: true,
      props: { surfboard: 110, awning: 70 },
    },
  },

  // --- Remaining 18 districts ---

  Shinjuku: {
    palette: { glass: '#1e526b', road: '#2c303a' },
    facade: { glassBias: 0.60, wetness: 0.72, reflectivity: 1.60, emissive: 0.95 },
    atmosphere: {
      moodOverride: { zenith: '#2b4c8c', horizon: '#a0bce0', bounce: '#6e6a6c', sun: '#ffe3c0', elevation: 30, azimuth: 235, land: '#7a7d84' },
      contrast: 1.16, wetGround: 0.70, depthDensity: 0.00026, depthTint: '#8cb0db',
    },
    signature: { key: 'shinjuku-towers-neon', neonRain: 0.85, props: { lantern: 140, awning: 100 } },
  },

  Ginza: {
    palette: { wallA: '#dcd9d0', wallB: '#edeae2', glass: '#2c5c72', trim: '#252930' },
    facade: { glassBias: 0.55, weathering: 0.05, wetness: 0.35, reflectivity: 1.45, emissive: 0.72, awning: '#28364a' },
    atmosphere: { contrast: 1.08, wetGround: 0.32, depthDensity: 0.00022, depthTint: '#a6c2e2' },
    signature: { key: 'ginza-luxury-glass', neonRain: 0.25, props: { awning: 130, lantern: 50 } },
  },

  Asakusa: {
    palette: { wallA: '#c9b393', wallB: '#dfd1b8', stone: '#b8ac98', roofTile: '#474c54' },
    facade: { glassBias: 0.06, weathering: 0.28, wetness: 0.16, reflectivity: 0.85, emissive: 0.52, awning: '#b82e24' },
    roof: { chimney: 0.05, antenna: 0.15, dormer: 0.0, tank: 0.05, ac: 0.35, solar: 0.10, parapet: 0.6 },
    atmosphere: {
      moodOverride: { zenith: '#5e79b2', horizon: '#f0c694', bounce: '#7a6650', sun: '#ffd89e', elevation: 26, azimuth: 248, land: '#998c76' },
      hazeWarmth: 0.28, contrast: 1.02, wetGround: 0.15, depthDensity: 0.00028, depthTint: '#e3c49d',
    },
    signature: { key: 'asakusa-sacred-lanterns', neonRain: 0.0, props: { lantern: 220, awning: 90 } },
  },

  Akihabara: {
    palette: { glass: '#1c4d6e', road: '#2d313b' },
    facade: { glassBias: 0.48, wetness: 0.78, reflectivity: 1.55, emissive: 1.0, awning: '#1f6fd1' },
    atmosphere: { contrast: 1.16, wetGround: 0.75, depthDensity: 0.00026, depthTint: '#8cb0db' },
    signature: { key: 'akihabara-electric-neon', neonRain: 0.90, props: { lantern: 120, awning: 110 } },
  },

  Roppongi: {
    palette: { glass: '#265874', wallA: '#c4c8cc' },
    facade: { glassBias: 0.65, weathering: 0.08, wetness: 0.45, reflectivity: 1.55, emissive: 0.82 },
    atmosphere: { contrast: 1.12, wetGround: 0.42, depthDensity: 0.00024, depthTint: '#9ab9de' },
    signature: { key: 'roppongi-hills-glass', neonRain: 0.45, props: { lantern: 80, awning: 90 } },
  },

  Odaiba: {
    palette: { wallA: '#ccd4db', wallB: '#e6eaee', glass: '#2c6885' },
    facade: { glassBias: 0.70, weathering: 0.05, wetness: 0.25, reflectivity: 1.55, emissive: 0.55 },
    roof: { chimney: 0.0, antenna: 0.65, dormer: 0.0, tank: 0.05, ac: 0.45, solar: 0.55, parapet: 1.1 },
    atmosphere: { fogStart: 1.05, fogRange: 1.10, contrast: 1.06, wetGround: 0.22, depthDensity: 0.00020, depthTint: '#b4d0ee' },
    signature: { key: 'odaiba-bay-glass', neonRain: 0.15, props: { awning: 50 } },
  },

  Harajuku: {
    palette: { wallA: '#cfc8be', wallB: '#e6e0d6', glass: '#2d5c6c' },
    facade: { glassBias: 0.35, weathering: 0.10, wetness: 0.35, reflectivity: 1.25, emissive: 0.60, awning: '#d94c62' },
    vegetation: { density: 1.20 },
    atmosphere: { contrast: 1.06, wetGround: 0.30, depthDensity: 0.00024, depthTint: '#a6c4e2' },
    signature: { key: 'harajuku-boutique-park', neonRain: 0.25, props: { awning: 130, lantern: 90 } },
  },

  Ikebukuro: {
    palette: { glass: '#20556e', road: '#2d313a' },
    facade: { glassBias: 0.45, wetness: 0.68, reflectivity: 1.48, emissive: 0.90 },
    atmosphere: { contrast: 1.14, wetGround: 0.65, depthDensity: 0.00026, depthTint: '#90b2db' },
    signature: { key: 'ikebukuro-urban-neon', neonRain: 0.70, props: { lantern: 140, awning: 100 } },
  },

  Ueno: {
    palette: { wallA: '#c4b89e', wallB: '#ddd2ba', stone: '#bab09c' },
    facade: { glassBias: 0.14, weathering: 0.24, wetness: 0.18, reflectivity: 0.95, emissive: 0.42 },
    vegetation: { density: 1.25 },
    atmosphere: {
      moodOverride: { zenith: '#5d7ab2', horizon: '#edd0a4', bounce: '#7a6852', sun: '#ffdfb0', elevation: 29, azimuth: 244, land: '#948a74' },
      hazeWarmth: 0.26, contrast: 1.0, wetGround: 0.15, depthDensity: 0.00028, depthTint: '#dfcaa6',
    },
    signature: { key: 'ueno-park-pagoda', heroLandmark: { idx: 0, bearing: -0.4 }, neonRain: 0.0, props: { lantern: 110, awning: 70 } },
  },

  SaintGermain: {
    palette: { wallA: '#e3d8be', wallB: '#f0e8d4', stone: '#dcd0b4', roofZinc: '#6b7e92' },
    facade: { cornice: 1.40, bandAccent: 1.30, awning: '#6e1d26', emissive: 0.36 },
    street: { cobble: 0.75, curb: 0.90, bench: 1.0 },
    atmosphere: { hazeWarmth: 0.28, depthDensity: 0.00030, depthTint: '#e6c8a2' },
    signature: { key: 'saint-germain-cafes', skyRelief: 1.0, neonRain: 0.0, props: { terrace: 140, awning: 130 } },
  },

  Montmartre: {
    palette: { wallA: '#e6dcc4', wallB: '#f4ecda', stone: '#e2d6bc', roofZinc: '#6f8296' },
    facade: { cornice: 1.30, weathering: 0.18, awning: '#7a222c', emissive: 0.38 },
    street: { cobble: 0.90, curb: 0.85, bench: 0.95 },
    atmosphere: {
      moodOverride: { zenith: '#5478b4', horizon: '#efc08c', bounce: '#8c7258', sun: '#ffd088', elevation: 22, azimuth: 250, land: '#aa9b82' },
      hazeWarmth: 0.32, depthDensity: 0.00032, depthTint: '#ebc69a',
    },
    signature: { key: 'montmartre-cobbles-hill', skyRelief: 1.0, neonRain: 0.0, props: { terrace: 110, awning: 100 } },
  },

  LaDefense: {
    palette: { wallA: '#bfc7d0', wallB: '#dfe4ea', stone: '#c8cdd4', glass: '#2d5c82', roofZinc: '#5f6c78' },
    facade: { glassBias: 0.80, cornice: 0.65, weathering: 0.06, wetness: 0.25, reflectivity: 1.65, emissive: 0.55 },
    roof: { chimney: 0.0, antenna: 0.85, dormer: 0.0, tank: 0.05, ac: 0.65, solar: 0.40, parapet: 1.2 },
    street: { cobble: 0.0, curb: 0.70, bench: 0.65 },
    atmosphere: {
      moodOverride: { zenith: '#4368a8', horizon: '#bccfe8', bounce: '#706c68', sun: '#fff3dd', elevation: 38, azimuth: 240, land: '#98948c' },
      hazeWarmth: 0.14, contrast: 1.08, wetGround: 0.22, depthDensity: 0.00022, depthTint: '#b8cbe2',
    },
    signature: { key: 'ladefense-glass-arche', skyRelief: 1.0, neonRain: 0.0, props: { awning: 40 } },
  },

  MidtownManhattan: {
    palette: { wallA: '#9a4b38', wallB: '#cfc0ac', glass: '#2e557a', road: '#363942' },
    facade: { glassBias: 0.66, reflectivity: 1.65, weathering: 0.24, wetness: 0.26, cornice: 1.25, emissive: 0.65 },
    atmosphere: {
      moodOverride: { zenith: '#3a5798', horizon: '#dabaa4', bounce: '#6b5e54', sun: '#ffd6a2', elevation: 24, azimuth: 250, land: '#6e6c6b' },
      fogStart: 0.90, fogRange: 0.98, hazeWarmth: 0.22, contrast: 1.15, wetGround: 0.24, depthDensity: 0.00025, depthTint: '#cfb4a0',
    },
    traffic: { spacing: 18, mix: { car: 0.20, suv: 0.20, taxi: 0.42, van: 0.12, bus: 0.06 } },
    signature: { key: 'midtown-steam-skyline', skyRelief: 2.0, neonRain: 0.0, props: { steam: 130, scaffold: 70 } },
  },

  CityOfLondon: {
    roof: { clutter: 1 },
    palette: { wallA: '#965840', wallB: '#d6ceba', stone: '#c9c0ac', glass: '#2d4d63', roofZinc: '#555d68' },
    facade: { glassBias: 0.65, weathering: 0.16, wetness: 0.48, reflectivity: 1.55, cornice: 1.10 },
    atmosphere: {
      moodOverride: { zenith: '#657790', horizon: '#c0cad4', bounce: '#6b6962', sun: '#eeeae0', elevation: 29, azimuth: 216, land: '#8d8b80' },
      fogStart: 0.82, fogRange: 0.88, cloudCover: 0.36, contrast: 0.98, wetGround: 0.45, depthDensity: 0.00034, depthTint: '#b4c0cc',
    },
    traffic: { spacing: 27, mix: { car: 0.36, suv: 0.17, taxi: 0.16, van: 0.15, decker: 0.16 } },
    signature: { key: 'city-london-towers', skyRelief: 3.0, neonRain: 0.10, props: { flag: 70, awning: 50 } },
  },

  Seminyak: {
    palette: { wallA: '#c2926a', wallB: '#e3cca8', roofTile: '#c75c30' },
    atmosphere: { hazeWarmth: 0.26, depthDensity: 0.00030, depthTint: '#d0e4c8' },
    traffic: { spacing: 20, mix: { scooter: 0.68, car: 0.12, suv: 0.13, van: 0.06, taxi: 0.01 } },
    signature: { key: 'seminyak-beach-villas', skyRelief: 4.0, neonRain: 0.0, props: { surfboard: 120, awning: 90 } },
  },

  Kuta: {
    palette: { wallA: '#bd8d66', wallB: '#dec8a4', roofTile: '#c4582e' },
    atmosphere: { hazeWarmth: 0.25, depthDensity: 0.00028, depthTint: '#d0e4c8' },
    traffic: { spacing: 18, mix: { scooter: 0.70, car: 0.11, suv: 0.11, van: 0.06, taxi: 0.02 } },
    signature: { key: 'kuta-surf-strip', skyRelief: 4.0, neonRain: 0.0, props: { surfboard: 140, awning: 100 } },
  },

  Sanur: {
    palette: { wallA: '#c4966e', wallB: '#e5d0ad', roofTile: '#bf5a32' },
    atmosphere: { hazeWarmth: 0.28, depthDensity: 0.00030, depthTint: '#cde2c8' },
    traffic: { spacing: 23, mix: { scooter: 0.60, car: 0.16, suv: 0.15, van: 0.08, taxi: 0.01 }, boatMax: 16 },
    signature: { key: 'sanur-lagoon-boats', skyRelief: 4.0, neonRain: 0.0, props: { surfboard: 80, awning: 60 } },
  },

  Uluwatu: {
    palette: { wallA: '#b8946e', wallB: '#dac39f', stone: '#948674', roofTile: '#ba542c' },
    facade: { weathering: 0.22 },
    atmosphere: { hazeWarmth: 0.28, depthDensity: 0.00032, depthTint: '#d4e2c6' },
    traffic: { spacing: 24, mix: { scooter: 0.66, car: 0.12, suv: 0.14, van: 0.07, taxi: 0.01 } },
    signature: { key: 'uluwatu-cliff-temple', skyRelief: 4.0, neonRain: 0.0, openOnTemple: true, props: { surfboard: 120, awning: 60 } },
  },

  // --- Korea ---

  Myeongdong: {
    palette: { glass: '#2a5876', road: '#363a42', pavement: '#b2afa8' },
    facade: { glassBias: 0.46, wetness: 0.34, reflectivity: 1.30, emissive: 0.95, awning: '#e0362a' },
    atmosphere: {
      moodOverride: { zenith: '#4a70b0', horizon: '#c9d3df', bounce: '#7a736c', sun: '#ffe9c8', elevation: 34, azimuth: 228, land: '#8f8b84' },
      hazeWarmth: 0.20, contrast: 1.06, wetGround: 0.30, depthDensity: 0.00031, depthTint: '#c3cad2',
    },
    signature: { key: 'myeongdong-signboard-canyon', neonRain: 0.40, props: { awning: 150, lantern: 40 } },
  },

  Gangnam: {
    palette: { wallA: '#bdc3ca', wallB: '#dde1e6', glass: '#295e82', road: '#383c44' },
    facade: { glassBias: 0.68, cornice: 0.55, weathering: 0.08, wetness: 0.28, reflectivity: 1.60, emissive: 0.80 },
    atmosphere: {
      moodOverride: { zenith: '#3f66a8', horizon: '#bccbe0', bounce: '#706c68', sun: '#fff1d6', elevation: 36, azimuth: 232, land: '#8c8d8f' },
      hazeWarmth: 0.15, contrast: 1.10, wetGround: 0.22, depthDensity: 0.00028, depthTint: '#b6c6dc',
    },
    signature: { key: 'gangnam-glass-corridor', neonRain: 0.30, props: { awning: 80 } },
  },

  Hongdae: {
    palette: { wallA: '#cfc1ad', wallB: '#e6dccb', glass: '#31607a' },
    facade: { glassBias: 0.26, weathering: 0.22, wetness: 0.28, reflectivity: 1.15, emissive: 0.80, hueSpread: 0.16, awning: '#d94c62' },
    vegetation: { density: 1.0 },
    atmosphere: {
      moodOverride: { zenith: '#5478b4', horizon: '#d3d8de', bounce: '#706d6a', sun: '#ffeccc', elevation: 31, azimuth: 248, land: '#898a8a' },
      hazeWarmth: 0.12, contrast: 1.04, wetGround: 0.20, depthDensity: 0.00030, depthTint: '#c8cfd8',
    },
    signature: { key: 'hongdae-indie-lanes', neonRain: 0.25, props: { awning: 130, lantern: 50 } },
  },

  Gyeongbokgung: {
    palette: { wallA: '#cfc4b0', wallB: '#e4dac6', stone: '#c4baa6', roofTile: '#3e4248', pavement: '#b6ae9c' },
    facade: { glassBias: 0.22, weathering: 0.26, wetness: 0.16, reflectivity: 1.0, emissive: 0.45, awning: '#b8322a' },
    roof: { antenna: 0.35, tank: 0.25, ac: 0.55, parapet: 0.8 },
    street: { cable: 0.25, bench: 0.70, sign: 0.80 },
    vegetation: { density: 1.15 },
    atmosphere: {
      moodOverride: { zenith: '#5a7cb4', horizon: '#dcd5c8', bounce: '#756b5e', sun: '#ffe2b4', elevation: 30, azimuth: 245, land: '#8f8c84' },
      hazeWarmth: 0.16, contrast: 1.0, wetGround: 0.14, depthDensity: 0.00030, depthTint: '#d0cbc0',
    },
    signature: { key: 'gyeongbokgung-palace-hanok', neonRain: 0.0, props: { lantern: 170, awning: 50 } },
  },

  Haeundae: {
    palette: { wallA: '#c9c8c2', wallB: '#e2e0da', glass: '#2a6888' },
    facade: { glassBias: 0.62, weathering: 0.10, wetness: 0.24, reflectivity: 1.50, emissive: 0.62 },
    atmosphere: {
      moodOverride: { zenith: '#2f7bd6', horizon: '#cfe0ee', bounce: '#80898c', sun: '#fff0d0', elevation: 44, azimuth: 205, land: '#8d9090' },
      fogStart: 1.02, fogRange: 1.10, hazeWarmth: 0.10, contrast: 1.08, wetGround: 0.15, depthDensity: 0.00024, depthTint: '#b4d0ea',
    },
    signature: { key: 'haeundae-beach-towers', neonRain: 0.15, props: { awning: 70 } },
  },

  Gwangalli: {
    palette: { wallA: '#c6c5be', wallB: '#e0ded6', glass: '#2a6484' },
    facade: { glassBias: 0.54, weathering: 0.12, wetness: 0.22, reflectivity: 1.42, emissive: 0.72 },
    atmosphere: {
      moodOverride: { zenith: '#3b74c8', horizon: '#c8dcec', bounce: '#7e868a', sun: '#ffe9c0', elevation: 33, azimuth: 215, land: '#85898c' },
      fogStart: 1.0, fogRange: 1.08, hazeWarmth: 0.14, contrast: 1.06, wetGround: 0.18, depthDensity: 0.00026, depthTint: '#b2cce4',
    },
    signature: { key: 'gwangalli-bridge-bay', neonRain: 0.30, props: { awning: 90 } },
  },

  Nampo: {
    palette: { wallA: '#c4bcae', wallB: '#dcd4c4', stone: '#b4ac9c' },
    facade: { glassBias: 0.28, weathering: 0.32, wetness: 0.26, reflectivity: 1.10, emissive: 0.55, awning: '#2f6fb8' },
    street: { cable: 0.75, bin: 0.45 },
    atmosphere: {
      moodOverride: { zenith: '#4f78b5', horizon: '#d3d6d8', bounce: '#736f6a', sun: '#ffe9c8', elevation: 32, azimuth: 240, land: '#898884' },
      hazeWarmth: 0.12, contrast: 1.02, wetGround: 0.28, depthDensity: 0.00030, depthTint: '#c9cfd4',
    },
    signature: { key: 'nampo-market-harbour', neonRain: 0.15, props: { awning: 150, flag: 40 } },
  },
};

function mergeLook(base, patch) {
  if (!patch) return base;
  const out = {};
  for (const k of Object.keys(base)) {
    const bv = base[k], pv = patch[k];
    out[k] = pv && typeof bv === 'object' && !Array.isArray(bv) ? { ...bv, ...pv } : (pv ?? bv);
  }
  return out;
}

export function getLookProfile(city, districtId) {
  const base = CITY_PROFILES[city] || DEFAULT_LOOK;
  const over = districtId ? DISTRICT_OVERRIDES[districtId] : null;
  return over ? mergeLook(base, over) : base;
}

export function hexRgb(hex) {
  return [1, 3, 5].map(i => parseInt(hex.slice(i, i + 2), 16) / 255);
}

export function hexLinear(hex) {
  return hexRgb(hex).map(v => v * v);
}
