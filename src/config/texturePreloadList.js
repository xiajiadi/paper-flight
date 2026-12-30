import { isTouchDevice } from '../utils/deviceDetect';

// Load the same version for the scene and the preloader.
const touch = isTouchDevice();
const highDensity = window.devicePixelRatio > 1 && !/Android|iPhone|iPad|iPod/i.test(navigator.userAgent);
export const brickwork = highDensity ? '/textures/entrance/brickwork-hd.webp' : '/textures/entrance/wall_bricks_2.webp';
export const stonePath = highDensity ? '/textures/entrance/path-hd.webp' : '/textures/entrance/stone-path.webp';

// Only entry and corridor imagery belongs to the initial load.

// Entrance scene textures
export const ENTRANCE_TEXTURES = [
    // Core
    '/textures/paper-texture.webp',
    // Doors
    '/textures/doors/frame_sketch.webp',
    '/textures/doors/spring-offset-left.webp',
    '/textures/doors/breeze-right.webp',
    '/textures/doors/handle_left_sketch.webp',
    '/textures/doors/handle_right_sketch.webp',
    touch ? '/textures/doors/door_back.webp' : '/textures/doors/door_back_left_sketch.webp',
    touch ? '/textures/doors/pien_sketch.webp' : '/textures/doors/pien.webp',
    // Environment
    ...(!touch ? [
        '/textures/doors/breeze-right-wood.webp',
        '/textures/doors/spring-offset-left-wood.webp',
        '/textures/doors/handle_left_painted.webp',
        '/textures/doors/handle_right_painted.webp',
    ] : []),
    brickwork,
    stonePath,
    '/textures/entrance/floor_paper.webp',
    '/textures/entrance/belka.webp',
    '/textures/entrance/sign.webp',
    '/textures/common/jiadi.svg',
    '/textures/entrance/window_sketch.webp',
    '/textures/entrance/tree-composed.webp',
    '/textures/entrance/tree-hit-mask.png',
    '/textures/entrance/wind_chime_transparent.webp',
    '/textures/entrance/pot_with_duck.webp',
    '/textures/entrance/garden.webp',
    '/textures/entrance/dadi-composed.webp',
    '/textures/entrance/dadi_pupil.png',
    '/textures/entrance/kitten.webp',
    '/textures/entrance/kitten-body.webp',
];

// Corridor scene textures
export const CORRIDOR_TEXTURES = [
    // Walls/Floor/Ceiling
    '/textures/corridor/wall_texture.webp',
    '/textures/corridor/kawalekpodlogi.webp',
    '/textures/corridor/texturadoprogow.webp',
    '/textures/corridor/texturadrewnadonozekbiurka.webp',
    '/textures/corridor/ceiling_texture.webp',
    // Double doors (end of corridor)
    '/textures/corridor/doors/frame_sketch.webp',
    '/textures/corridor/doors/doorrleft.webp',
    '/textures/corridor/doors/dorright.webp',
    '/textures/corridor/doors/handle_left_sketch.webp',
    '/textures/corridor/doors/handle_right_sketch.webp',
    '/textures/corridor/doors/pien.webp',
    // Single side doors
    '/textures/corridor/doors/ramkasingledoors.webp',
    '/textures/corridor/doors/klamkadodrzwi.webp',
    '/textures/corridor/doors/backsingledoors.webp',
    '/textures/corridor/doors/drzwiprojekty.webp',
    '/textures/corridor/doors/drzwisocial.webp',
    '/textures/corridor/doors/drzwiabout.webp',
    '/textures/corridor/doors/drzwikontakt.webp',
    '/textures/corridor/doors/drzwiprojekty_painted.webp',
    '/textures/corridor/doors/drzwisocial_painted.webp',
    '/textures/corridor/doors/drzwiabout_painted.webp',
    '/textures/corridor/doors/drzwikontakt_painted.webp',
    // Signs
    '/textures/corridor/pustatabliczka.webp',
    // Decorations
    '/textures/corridor/decorations/while_true_loop.webp',
    '/textures/corridor/decorations/coffee_debug.webp',
    '/textures/corridor/decorations/idea_process.webp',
    '/textures/corridor/decorations/pencil-marks.webp',
    '/textures/corridor/decorations/paper_airplane.webp',
    '/textures/corridor/decorations/hunnu.webp',
    // CorridorDecorations - frames, furniture, lamps
    '/textures/corridor/hunnu-winter.webp',
    '/textures/corridor/hunnu-colour.webp',
    '/textures/corridor/ramkanazdjecieduza.webp',
    '/textures/corridor/ramkanazdjecieduza_painted.webp',
    '/textures/corridor/ramkanazdjeciemala.webp',
    '/textures/corridor/crabapple.webp',
    '/textures/corridor/taozi-lake.webp',
    '/textures/corridor/orange-isle.webp',
    '/textures/corridor/yuelu.webp',
    '/textures/corridor/desk-portrait.webp',
    '/textures/corridor/kratkawentylacyjna.webp',
    '/textures/corridor/kwiatekwdoniczce.webp',
    '/textures/corridor/kratanalampy.webp',
    '/textures/corridor/bokilampy.webp',
    '/textures/corridor/gorastolika.webp',
    '/textures/corridor/szafkaprzod.webp',
    '/textures/corridor/szafkaprzodgora.webp',
    // DoorSection extras
    '/textures/corridor/strzalka.webp',
    '/textures/corridor/doors/door_back.webp',
    '/textures/corridor/doors/klamkadodrzwi_painted.webp',
];

// Standard HTML Image assets (preloaded via new Image() in App.jsx)
export const IMAGE_ASSETS = [
    '/images/ink-splash.webp',
    '/images/map.webp',
    '/images/map_about_painted.webp',
    '/images/map_contact_painted.webp',
    '/images/map_gallery_painted.webp',
    '/images/map_studio_painted.webp',
    '/images/pin-slot.webp',
];

// Contact Room textures (loaded via useTexture / drei)
export const CONTACT_TEXTURES = [
    '/textures/clouds/254b8ec8-d6f7-4275-956f-7bab65b2ce2d.webp',
    '/textures/contact/faletopdown.webp',
    '/textures/contact/molo.webp',
    '/textures/contact/latarnia.webp',
    '/textures/contact/statek.webp',
    '/textures/contact/paper_form.webp',
    '/textures/contact/send_button.webp',
    '/textures/contact/beczka.webp',
    '/textures/contact/beczka_painted.webp',
];

// About Room textures (loaded via useLoader(TextureLoader))
export const ABOUT_TEXTURES = [
    '/textures/about/cloud-rest.webp',
    '/textures/about/postcards.webp',
    '/textures/about/valley.webp',
    '/textures/corridor/orange-isle.webp',
    // Clouds
    '/textures/clouds/1131c3eb-dfae-423f-924b-ff39d8ccd6dc.webp',
    '/textures/clouds/254b8ec8-d6f7-4275-956f-7bab65b2ce2d.webp',
    '/textures/clouds/2cc88dd1-483c-466d-b07e-f8308c61ccbe.webp',
    '/textures/clouds/5606fcc0-3252-447d-a58a-7bcbac73229a.webp',
    '/textures/clouds/7882dc72-3d01-41fb-ac0e-d07b0184ebc1.webp',
    '/textures/clouds/9b2ca72f-7bd0-473b-ba6e-dd9e0eb79d35.webp',
    '/textures/clouds/c83293c6-d90c-4a32-8d9d-5ac9af7e2296.webp',
    '/textures/clouds/f6e358bc-d27c-41dd-95f4-6787a835c41e.webp',
];

