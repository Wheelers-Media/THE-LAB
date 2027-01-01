// Photos that follow the shop front in the full-width scroll (home and /gallery/). Each list is one spot: it shows one photo and
// moves on to the next every Monday, so the scroll changes weekly by itself. To add a finished photo: export it 16:9 to
// src/assets/reel/<src>.jpg (1600 px wide) and <src>-2200.jpg, then add a line to the list it belongs to.
// Only photos the shop has approved. x and y (0 to 1) say which part to keep in view when the screen is narrower or wider than the photo.
window.LAB_REEL = [
    [
        {"src": "lighting-cfmoto-gridiron-amber-lights", "name": "Amber lights", "sub": "CFMOTO with a Gridiron bumper", "alt": "CFMOTO side-by-side with a Gridiron bumper and amber lights on", "x": 0.55, "y": 0.4},
        {"src": "lighting-gmc-denali-wheel-lights", "name": "Wheel lights", "sub": "GMC Denali", "alt": "White GMC Denali with lit wheel wells in the shop", "x": 0.45, "y": 0.7},
        {"src": "lighting-ram-mint-wheel-close-up", "name": "Lit wheels", "sub": "Ram 1500", "alt": "Mint green Ram 1500 wheel lit from behind", "x": 0.75, "y": 0.5}
    ],
    [
        {"src": "shop-ram-on-lift-hexagon-lights", "name": "On the lift", "sub": "Ram heavy duty", "alt": "Ram heavy duty truck on the lift under hexagon lights at THE LAB", "x": 0.75, "y": 0.55},
        {"src": "shop-bumper-removal-impact-gun", "name": "Bumper off", "sub": "In our Fort St. John shop", "alt": "Impact gun taking a bumper off a blue truck at THE LAB", "x": 0.35, "y": 0.4}
    ],
    [
        {"src": "bumper-ford-dark-blue-full-tube", "name": "Full tube bumper", "sub": "Dark blue Ford Super Duty", "alt": "Dark blue Ford Super Duty with a black full tube front bumper", "x": 0.45, "y": 0.3},
        {"src": "bumper-ford-white-black-bumper-angle", "name": "Black on white", "sub": "Front bumper on a Ford Super Duty", "alt": "White Ford Super Duty with a black front bumper", "x": 0.35, "y": 0.5},
        {"src": "bumper-ram-grey-trigger-front", "name": "Trigger bumper", "sub": "Grey Ram", "alt": "Grey Ram with a Trigger front bumper", "x": 0.5, "y": 0.5}
    ],
    [
        {"src": "tint-can-am-defender-camo", "name": "SxS tint", "sub": "Camo Can-Am Defender", "alt": "Camo Can-Am Defender with tinted windows in the shop", "x": 0.45, "y": 0.5},
        {"src": "tint-ford-f150-white-outside-shop", "name": "Window tint", "sub": "White Ford F-150", "alt": "White Ford F-150 with tinted windows outside THE LAB", "x": 0.7, "y": 0.3},
        {"src": "tint-ford-f350-front-windows", "name": "Front windows", "sub": "Tint on a Ford F-350", "alt": "Red Ford F-350 with tinted front windows", "x": 0.6, "y": 0.5}
    ],
    [
        {"src": "mudflap-ford-white-trigger", "name": "White mud flaps", "sub": "Trigger flaps on a white Ford", "alt": "White Ford truck with white Trigger mud flaps", "x": 0.4, "y": 0.7},
        {"src": "mudflap-gmc-at4-black-trigger", "name": "Black mud flaps", "sub": "Trigger flaps on a GMC AT4", "alt": "Black GMC AT4 with black Trigger mud flaps", "x": 0.4, "y": 0.5}
    ],
    [
        {"src": "detailing-corvette-red-interior", "name": "Red interior", "sub": "Corvette detail", "alt": "Detailed red leather Corvette interior", "x": 0.45, "y": 0.5},
        {"src": "detailing-ford-wheel-iron-remover", "name": "Iron remover", "sub": "Ford wheel, mid-clean", "alt": "Ford wheel with iron remover turning purple during a detail", "x": 0.5, "y": 0.5},
        {"src": "detailing-ford-f150-foam-wash", "name": "Washed clean", "sub": "Ford F-150", "alt": "Clean black Ford F-150 in the wash bay", "x": 0.7, "y": 0.5}
    ]
];
