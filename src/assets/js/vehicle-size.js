// Vehicle picker: year, make and model (plus a seat count when the model came both ways) decide the price size, so the
// customer never picks a size. Used by the detailing and tint walkthroughs and by the booking form (intake.js, quote.js).
// This file holds sizes only. Prices stay on the service pages.
//
// THE LAB's rule: detailing Small = 5 and 6 seats, Large = 7 and 8 seats and vans. Tint = sedan, crew cab truck or SUV.
// To fix a vehicle, find it in MAKES below. Each model is "Name:type" or "Name:type:firstYear-lastYear". Types:
//   c  car, coupe, hatchback or wagon  -> detailing small, tint sedan
//   t  pickup                          -> detailing small, tint truck
//   s  SUV with 5 seats or fewer       -> detailing small, tint SUV
//   m  SUV that came both ways         -> ask how many seats, tint SUV
//   l  SUV with 7 or 8 seats           -> detailing large, tint SUV
//   v  minivan                         -> detailing large, tint by window (4 side windows behind the front doors)
//   f  full-size or cargo van          -> detailing large, tint by window (the customer counts the side windows)
// Vans have no tint package: glass runs from none behind the front doors to ten or more, so they are priced per window (Eric, 2026-12-26).
//   x  side-by-side                    -> SxS tint pricing
// Year ranges only trim the list and are read one year wider on each side; a model that is not listed can still be typed in.
(function () {
    'use strict';
    const MAKES = {
        'Acura': 'ADX:s:2025-, CL:c:1997-2003, CSX:c:2005-2011, EL:c:1997-2005, ILX:c:2013-2022, Integra:c, Legend:c:1986-1995, MDX:l:2001-, RDX:s:2007-, RL:c:1996-2012, RLX:c:2014-2020, RSX:c:2002-2006, TL:c:1996-2014, TLX:c:2015-2025, TSX:c:2004-2014, ZDX:s:2010-2024',
        'Alfa Romeo': '4C:c:2015-2020, Giulia:c:2017-, Stelvio:s:2018-, Tonale:s:2023-',
        'Audi': 'A3:c:2006-, A4:c:1996-2025, A5:c:2008-, A6:c:1995-, A7:c:2012-, A8:c:1997-, Allroad:c:2001-, e-tron:s:2019-2023, e-tron GT:c:2022-, Q3:s:2015-, Q4 e-tron:s:2022-, Q5:s:2009-, Q6 e-tron:s:2025-, Q7:m:2007-, Q8:s:2019-, R8:c:2008-2023, RS 3:c:2017-, RS 5:c:2013-, RS 6 Avant:c:2021-, RS 7:c:2014-, RS Q8:s:2020-, S3:c:2015-, S4:c:2000-2025, S5:c:2008-, S6:c, S7:c:2013-, S8:c, SQ5:s:2014-, SQ7:m:2020-, SQ8:s:2020-, TT:c:2000-2023',
        'BMW': '1 Series:c:2008-2013, 2 Series:c:2014-, 3 Series:c, 4 Series:c:2014-, 5 Series:c, 6 Series:c, 7 Series:c, 8 Series:c, i3:c:2014-2021, i4:c:2022-, i5:c:2024-, i7:c:2023-, i8:c:2014-2020, iX:s:2022-, iX3:s:2026-, M2:c:2016-, M3:c, M4:c:2015-, M5:c, M8:c:2020-, X1:s:2012-, X2:s:2018-, X3:s:2004-, X4:s:2015-2025, X5:m:2000-, X6:s:2008-, X7:l:2019-, XM:s:2023-, Z3:c:1996-2002, Z4:c:2003-',
        'Buick': 'Allure:c:2005-2010, Cascada:c:2016-2019, Century:c:-2005, Enclave:l:2008-, Encore:s:2013-2022, Encore GX:s:2020-, Envision:s:2016-, Envista:s:2024-, LaCrosse:c:2005-2019, LeSabre:c:-2005, Lucerne:c:2006-2011, Rainier:s:2004-2007, Regal:c, Rendezvous:m:2002-2007, Terraza:v:2005-2007, Verano:c:2012-2017',
        'Cadillac': 'ATS:c:2013-2019, CT4:c:2020-, CT5:c:2020-, CT6:c:2016-2020, CTS:c:2003-2019, DeVille:c:-2005, DTS:c:2006-2011, Eldorado:c:-2002, Escalade:l:1999-, Escalade ESV:l:2003-, Escalade EXT:t:2002-2013, Escalade IQ:l:2025-, Lyriq:s:2023-, Optiq:s:2025-, Seville:c:-2004, SRX:m:2004-2016, STS:c:2005-2011, Vistiq:l:2026-, XT4:s:2019-, XT5:s:2017-, XT6:l:2020-, XTS:c:2013-2019',
        'Chevrolet': 'Astro:f:1985-2005, Avalanche:t:2002-2013, Aveo:c:2004-2011, Blazer:s, Blazer EV:s:2024-, Bolt EUV:s:2022-2023, Bolt EV:c:2017-, Camaro:c:-2024, Captiva Sport:s:2012-2015, Cavalier:c:-2005, City Express:f:2015-2018, Cobalt:c:2005-2010, Colorado:t:2004-, Corvette:c, Cruze:c:2011-2019, El Camino:c:-1987, Epica:c:2004-2006, Equinox:s:2005-, Equinox EV:s:2024-, Express:f:1996-, HHR:c:2006-2011, Impala:c, Lumina:c:1990-2001, Malibu:c, Monte Carlo:c:-2007, Optra:c:2004-2007, Orlando:l:2012-2014, S-10:t:1982-2004, Silverado 1500:t:1999-, Silverado 2500HD:t:1999-, Silverado 3500HD:t:1999-, Silverado 4500HD / 5500HD / 6500HD:t:2019-, Silverado EV:t:2024-, C/K Pickup:t:-2000, Sonic:c:2012-2020, Spark:c:2013-2022, SSR:t:2003-2006, Suburban:l, Tahoe:l:1995-, Tracker:s:1998-2004, TrailBlazer:s:2002-, TrailBlazer EXT:l:2002-2006, Traverse:l:2009-, Trax:s:2013-, Uplander:v:2005-2009, Venture:v:1997-2005, Volt:c:2011-2019',
        'Chrysler': '200:c:2011-2017, 300:c:1999-2023, Aspen:l:2007-2009, Concorde:c:1993-2004, Crossfire:c:2004-2008, Grand Caravan:v:2021-, Intrepid:c:1993-2004, Pacifica:v:2017-, Pacifica (2004 to 2008):m:2004-2008, PT Cruiser:c:2001-2010, Sebring:c:1995-2010, Town & Country:v:1990-2016',
        'Dodge': 'Avenger:c, Caliber:c:2007-2012, Caravan:v:-2007, Challenger:c:2008-2023, Charger:c:2006-, Dakota:t:1987-2011, Dart:c:2013-2016, Durango:m:1998-, Grand Caravan:v:-2020, Hornet:s:2023-2025, Intrepid:c:1993-2004, Journey:m:2009-2020, Magnum:c:2005-2008, Neon:c:1995-2005, Nitro:s:2007-2012, Power Wagon:t, Ram 1500:t:1994-2012, Ram 2500:t:1994-2012, Ram 3500:t:1994-2012, Ram Van:f:-2003, Ram W150 / D150:t:-1993, Ram W250 / D250:t:-1993, Ram W350 / D350:t:-1993, Sprinter:f:2003-2009, SX 2.0:c:2003-2005, Viper:c:1992-2017',
        'Fiat': '124 Spider:c:2017-2020, 500:c:2012-, 500L:c:2014-2020, 500X:s:2016-2023',
        'Ford': 'Aerostar:v:1986-1997, Aspire:c:1994-1997, Bronco:s, Bronco Sport:s:2021-, C-Max:c:2013-2018, Contour:c:1995-2000, Crown Victoria:c:-2011, E-150:f, E-250:f, E-350:f, E-450:f, EcoSport:s:2018-2022, Edge:s:2007-2024, Escape:s:2001-, Escort:c:-2003, Excursion:l:2000-2005, Expedition:l:1997-, Expedition MAX / EL:l:2007-, Explorer:m:1991-, Explorer Sport Trac:t:2001-2010, F-150:t, F-150 Lightning:t:2022-, F-250 Super Duty:t, F-350 Super Duty:t, F-450 Super Duty:t, F-550 Super Duty:t, F-600 Super Duty:t:2020-, Fiesta:c:2011-2019, Five Hundred:c:2005-2007, Flex:m:2009-2019, Focus:c:2000-2018, Freestar:v:2004-2007, Freestyle:m:2005-2007, Fusion:c:2006-2020, GT:c, Maverick:t:2022-, Mustang:c, Mustang Mach-E:s:2021-, Ranger:t, Taurus:c:1986-2019, Taurus X:m:2008-2009, Thunderbird:c:-2005, Transit:f:2015-, Transit Connect:f:2010-2023, Windstar:v:1995-2003',
        'Genesis': 'G70:c:2019-, G80:c:2017-, G90:c:2017-, GV60:s:2023-, GV70:s:2022-, GV80:m:2021-',
        'GMC': 'Acadia:m:2007-, Canyon:t:2004-, Envoy:s:1998-2009, Envoy XL:l:2002-2006, Hummer EV Pickup:t:2022-, Hummer EV SUV:s:2024-, Jimmy:s:-2005, Safari:f:1985-2005, Savana:f:1996-, Sierra 1500:t, Sierra 2500HD:t, Sierra 3500HD:t, Sierra EV:t:2024-, Sonoma:t:1991-2004, Suburban:l:-1999, Terrain:s:2010-, Yukon:l:1992-, Yukon XL:l:2000-',
        'Honda': 'Accord:c, Accord Crosstour:c:2010-2015, Civic:c, Clarity:c:2017-2021, CR-V:m:1997-, CR-Z:c:2011-2016, Del Sol:c:1993-1997, Element:s:2003-2011, Fit:c:2007-2020, HR-V:s:2016-, Insight:c, Odyssey:v:1995-, Passport:s, Pilot:l:2003-, Prelude:c, Prologue:s:2024-, Ridgeline:t:2006-, S2000:c:2000-2009',
        'Hummer': 'H1:t:-2006, H2:m:2003-2009, H2 SUT:t:2005-2009, H3:s:2006-2010, H3T:t:2009-2010',
        'Hyundai': 'Accent:c:1995-2022, Azera:c:2006-2017, Elantra:c:1992-, Elantra GT:c:2013-2020, Entourage:v:2007-2009, Equus:c:2011-2016, Genesis:c:2009-2016, Genesis Coupe:c:2010-2016, Ioniq:c:2017-2022, Ioniq 5:s:2022-, Ioniq 6:c:2023-, Ioniq 9:l:2026-, Kona:s:2018-, Nexo:s:2019-, Palisade:l:2020-, Santa Cruz:t:2022-, Santa Fe:m:2001-, Santa Fe Sport:s:2013-2018, Santa Fe XL:l:2013-2019, Sonata:c:1989-, Tiburon:c:1997-2008, Tucson:s:2005-, Veloster:c:2012-2022, Venue:s:2020-, Veracruz:l:2007-2012',
        'Infiniti': 'EX35 / EX37:s:2008-2013, FX35 / FX45 / FX50:s:2003-2013, G25 / G35 / G37:c:2003-2013, I30 / I35:c:1996-2004, JX35:l:2013-2013, M35 / M37 / M45 / M56:c:2003-2013, Q50:c:2014-2024, Q60:c:2014-2022, Q70:c:2014-2019, QX30:s:2017-2019, QX4:s:1997-2003, QX50:s:2014-2025, QX55:s:2022-2025, QX56:l:2004-2013, QX60:l:2014-, QX70:s:2014-2017, QX80:l:2014-',
        'Isuzu': 'Ascender:m:2003-2008, NPR / N-Series:t, Rodeo:s:1991-2004, Trooper:s:1984-2002',
        'Jaguar': 'E-Pace:s:2018-2024, F-Pace:s:2017-, F-Type:c:2014-2024, I-Pace:s:2019-2024, S-Type:c:2000-2008, X-Type:c:2002-2008, XE:c:2017-2020, XF:c:2009-2024, XJ:c:-2019, XK:c:1997-2015',
        'Jeep': 'Cherokee:s, Commander:l:2006-2010, Compass:s:2007-, Gladiator:t:2020-, Grand Cherokee:s:1993-, Grand Cherokee L:m:2021-, Grand Wagoneer:l:2022-, Liberty:s:2002-2012, Patriot:s:2007-2017, Recon:s:2026-, Renegade:s:2015-2023, TJ:s:1997-2006, Wagoneer:l:2022-, Wagoneer S:s:2024-, Wrangler:s:1987-, YJ:s:1987-1995',
        'Kia': 'Amanti:c:2004-2009, Borrego:l:2009-2011, Cadenza:c:2014-2020, Carnival:v:2022-, EV3:s:2025-, EV4:c:2026-, EV5:s:2025-, EV6:s:2022-, EV9:m:2024-, Forte:c:2010-2024, K4:c:2025-, K5:c:2021-, K900:c:2015-2020, Magentis:c:2001-2010, Niro:s:2017-, Optima:c:2011-2020, Rio:c:2001-2023, Rondo:m:2007-2017, Sedona:v:2002-2021, Seltos:s:2021-, Sorento:m:2003-, Soul:c:2010-2025, Spectra:c:2000-2009, Sportage:s:1995-, Stinger:c:2018-2023, Telluride:l:2020-',
        'Land Rover': 'Defender 90:s:2021-, Defender 110:m:2020-, Defender 130:l:2023-, Discovery:m:1994-, Discovery Sport:m:2015-, Freelander:s:2002-2005, LR2:s:2007-2015, LR3:m:2005-2009, LR4:m:2010-2016, Range Rover:m, Range Rover Evoque:s:2012-, Range Rover Sport:m:2006-, Range Rover Velar:s:2018-',
        'Lexus': 'CT 200h:c:2011-2017, ES:c:1990-, GS:c:1993-2020, GX:m:2003-, HS 250h:c:2010-2012, IS:c:2001-, LC:c:2018-, LS:c:1990-, LX:m:1996-, NX:s:2015-, RC:c:2015-2025, RX:s:1999-, RX L:l:2018-2022, RZ:s:2023-, SC:c:1992-2010, TX:l:2024-, UX:s:2019-',
        'Lincoln': 'Aviator:l:2003-, Continental:c, Corsair:s:2020-, LS:c:2000-2006, Mark LT:t:2006-2008, MKC:s:2015-2019, MKS:c:2009-2016, MKT:l:2010-2019, MKX:s:2007-2018, MKZ:c:2006-2020, Nautilus:s:2019-, Navigator:l:1998-, Navigator L:l:2007-, Town Car:c:-2011, Zephyr:c:2006-2006',
        'Maserati': 'Ghibli:c:2014-2024, GranTurismo:c:2008-, Grecale:s:2023-, Levante:s:2017-2024, Quattroporte:c:2004-2024',
        'Mazda': '2:c:2011-2014, 3:c:2004-, 5:m:2006-2017, 6:c:2003-2021, 626:c:-2002, B-Series:t:-2010, CX-3:s:2016-2022, CX-30:s:2020-, CX-5:s:2013-, CX-50:s:2023-, CX-7:s:2007-2012, CX-70:s:2025-, CX-9:l:2007-2023, CX-90:m:2024-, MPV:v:1989-2006, MX-30:s:2022-2023, MX-5 Miata:c:1990-, Protege:c:1990-2003, RX-7:c:-1995, RX-8:c:2004-2011, Tribute:s:2001-2011',
        'Mercedes-Benz': 'A-Class:c:2019-, AMG GT:c:2016-, B-Class:c:2006-2019, C-Class:c:1994-, CLA:c:2014-, CLE:c:2024-, CLK:c:1998-2009, CLS:c:2006-2023, E-Class:c, EQB:m:2022-, EQE Sedan:c:2023-, EQE SUV:s:2023-, EQS Sedan:c:2022-, EQS SUV:m:2023-, G-Class:s:2002-, GL-Class:l:2007-2016, GLA:s:2015-, GLB:m:2020-, GLC:s:2016-, GLE:m:2016-, GLK:s:2010-2015, GLS:l:2017-, M-Class / ML:m:1998-2015, Metris:f:2016-2023, R-Class:m:2006-2013, S-Class:c, SL:c, SLK / SLC:c:1998-2020, Sprinter:f:2010-',
        'Mercury': 'Cougar:c:-2002, Grand Marquis:c:-2011, Mariner:s:2005-2011, Milan:c:2006-2011, Mountaineer:m:1997-2010, Sable:c:-2009, Villager:v:1993-2002',
        'MINI': 'Clubman:c:2008-2024, Convertible:c:2005-, Cooper:c:2002-, Countryman:s:2011-, Coupe / Roadster:c:2012-2015, Paceman:s:2013-2016',
        'Mitsubishi': 'Eclipse:c:1990-2012, Eclipse Cross:s:2018-, Endeavor:s:2004-2011, Galant:c:-2012, i-MiEV:c:2012-2017, Lancer:c:2002-2017, Mirage:c, Montero:m:-2006, Outlander:m:2003-, RVR:s:2011-',
        'Nissan': '350Z:c:2003-2009, 370Z:c:2009-2020, Altima:c:1993-, Ariya:s:2023-, Armada:l:2004-, Cube:c:2009-2014, Frontier:t:1998-, GT-R:c:2009-2024, Hardbody Pickup:t:-1997, Juke:s:2011-2017, Kicks:s:2018-, Leaf:c:2011-, Maxima:c:-2023, Micra:c:2015-2019, Murano:s:2003-, NV200:f:2013-2021, NV1500 / NV2500 / NV3500:f:2012-2021, Pathfinder:m:1987-, Qashqai:s:2017-2023, Quest:v:1993-2017, Rogue:m:2008-, Sentra:c, Titan:t:2004-2024, Titan XD:t:2016-2024, Versa:c:2007-, X-Trail:s:2005-2006, Xterra:s:2000-2015, Z:c:2023-, 240SX / 300ZX:c:-1998',
        'Oldsmobile': 'Alero:c:1999-2004, Bravada:s:1991-2004, Cutlass:c:-1999, Intrigue:c:1998-2002, Silhouette:v:1990-2004',
        'Plymouth': 'Breeze:c:1996-2000, Neon:c:1995-2001, Voyager / Grand Voyager:v:-2000',
        'Polestar': '1:c:2020-2021, 2:c:2021-, 3:s:2024-, 4:s:2025-',
        'Pontiac': 'Aztek:s:2001-2005, Bonneville:c:-2005, Firebird / Trans Am:c:-2002, G3 / Wave:c:2005-2010, G5 / Pursuit:c:2005-2010, G6:c:2005-2010, G8:c:2008-2009, Grand Am:c:-2005, Grand Prix:c:-2008, Montana:v:1999-2009, Solstice:c:2006-2009, Sunfire:c:1995-2005, Torrent:s:2006-2009, Vibe:c:2003-2010',
        'Porsche': '718 Boxster / Cayman:c:1997-, 911:c, 944 / 968:c:-1995, Cayenne:s:2003-, Macan:s:2015-, Panamera:c:2010-, Taycan:c:2020-',
        'Ram': '1500:t:2010-, 1500 Classic:t:2019-2024, 2500:t:2010-, 3500:t:2010-, 4500:t:2010-, 5500:t:2010-, C/V Cargo Van:f:2012-2015, ProMaster:f:2014-, ProMaster City:f:2015-2022',
        'Rivian': 'R1S:l:2022-, R1T:t:2022-, R2:s:2026-',
        'Saab': '9-3:c:1999-2011, 9-5:c:1999-2011, 9-7X:s:2005-2009',
        'Saturn': 'Astra:c:2008-2009, Aura:c:2007-2009, Ion:c:2003-2007, L-Series:c:2000-2005, Outlook:l:2007-2010, Relay:v:2005-2007, S-Series:c:1991-2002, Sky:c:2007-2009, Vue:s:2002-2010',
        'Scion': 'FR-S:c:2013-2016, iQ:c:2012-2015, tC:c:2005-2016, xB:c:2004-2015, xD:c:2008-2014',
        'Smart': 'Fortwo:c:2005-2019',
        'Subaru': 'Ascent:l:2019-, Baja:t:2003-2006, BRZ:c:2013-, Crosstrek / XV:s:2013-, Forester:s:1998-, Impreza:c:1993-, Legacy:c:1990-2025, Outback:s:1995-, Solterra:s:2023-, Trailseeker:s:2026-, Tribeca:m:2006-2014, Uncharted:s:2026-, WRX / STI:c:2002-',
        'Suzuki': 'Aerio:c:2002-2007, Equator:t:2009-2012, Grand Vitara:s:1999-2013, Kizashi:c:2010-2013, Samurai:s:1985-1995, Sidekick / Vitara:s:1989-2004, Swift:c, SX4:c:2007-2013, XL-7:m:1999-2009',
        'Tesla': 'Cybertruck:t:2024-, Model 3:c:2017-, Model S:c:2012-, Model X:m:2016-, Model Y:m:2020-, Roadster:c:2008-2012',
        'Toyota': '4Runner:m, 86 / GR86:c:2017-, Avalon:c:1995-2022, bZ4X / bZ:s:2023-, C-HR:s:2018-, Camry:c, Camry Solara:c:1999-2008, Celica:c:-2005, Corolla:c, Corolla Cross:s:2022-, Corolla Hatchback / iM:c:2016-, Crown:c:2023-, Crown Signia:s:2025-, Echo:c:2000-2005, FJ Cruiser:s:2007-2014, GR Corolla:c:2023-, Grand Highlander:l:2024-, Highlander:m:2001-, Land Cruiser:s:2024-, Land Cruiser (before 2022):m:-2021, Matrix:c:2003-2014, Mirai:c:2016-, MR2:c:-2005, Pickup:t:-1995, Previa:v:1991-1997, Prius:c:2001-, Prius c:c:2012-2019, Prius v:c:2012-2017, RAV4:m:1996-, Sequoia:l:2001-, Sienna:v:1998-, Supra:c, T100:t:1993-1998, Tacoma:t:1995-, Tercel:c:-1999, Tundra:t:2000-, Venza:s:2009-, Yaris:c:2006-2020',
        'Volkswagen': 'Arteon:c:2019-2024, Atlas:m:2018-, Atlas Cross Sport:s:2020-, Beetle:c, Cabrio:c:-2002, CC:c:2009-2017, Eos:c:2007-2016, Eurovan:f:1992-2003, Golf:c, Golf Alltrack:c:2017-2019, Golf R:c:2012-, Golf SportWagen:c:2015-2019, GTI:c, ID.4:s:2021-, ID. Buzz:v:2024-, Jetta:c, Passat:c, Phaeton:c:2004-2006, Rabbit:c, Routan:v:2009-2014, Taos:s:2022-, Tiguan:m:2009-, Touareg:s:2004-2017',
        'Volvo': 'C30:c:2007-2013, C40:s:2022-2025, C70:c:1998-2013, EX30:s:2025-, EX90:m:2025-, S40:c:2000-2011, S60:c:2001-, S70 / 850:c:1993-2000, S80:c:1999-2016, S90:c:2017-, V50:c:2005-2011, V60:c:2015-, V70:c:1998-2010, V90:c:2017-, XC40:s:2019-, XC60:s:2010-, XC70:c:2003-2016, XC90:m:2003-',
    };
    // side-by-sides are priced for tint only
    const SXS = {
        'Polaris': 'General:x, Ranger:x, RZR:x, Xpedition:x',
        'Can-Am': 'Commander:x, Defender:x, Maverick:x',
        'CFMOTO': 'UForce:x, ZForce:x',
        'Arctic Cat': 'Prowler:x, Wildcat:x',
        'Honda (side-by-side)': 'Pioneer:x, Talon:x',
        'Kawasaki': 'Mule:x, Ridge:x, Teryx:x',
        'Yamaha': 'RMAX:x, Viking:x, Wolverine:x, YXZ1000R:x',
    };
    // what people type -> the make in the list (used to match a vehicle saved before this picker existed)
    const ALIAS = { chevy: 'Chevrolet', volkswagon: 'Volkswagen', vw: 'Volkswagen', mercedes: 'Mercedes-Benz', benz: 'Mercedes-Benz', landrover: 'Land Rover', rangerover: 'Land Rover', dodgeram: 'Ram', canam: 'Can-Am' };
    // models that were sold under two names, or that people shorten
    const NICK = { Ram: { ram1500: '1500', ram2500: '2500', ram3500: '3500', ram4500: '4500', ram5500: '5500' } };

    const OTHER = 'Not listed';
    const NOW = new Date().getFullYear();
    const FIRST = 1950;
    const KIND = { c: 'car', t: 'truck', s: 'suv', m: 'suv', l: 'suv', v: 'van', f: 'van', x: 'sxs' };
    const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/"/g, '&quot;');
    const key = (s) => String(s || '').toLowerCase().replace(/[^a-z0-9]/g, '');

    const parse = (o) => Object.fromEntries(Object.entries(o).map(([make, list]) => [make, list.split(', ').map((m) => {
        const [, name, type, , from, to] = m.match(/^(.*?):([a-z])(:(\d*)-(\d*))?$/);
        return { name, type, from: from ? +from - 1 : 0, to: to ? +to + 1 : 9999 };
    })]));
    const CARS = parse(MAKES), RIGS = parse(SXS);
    const modelsOf = (make) => CARS[make] || RIGS[make] || null;
    const modelsFor = (make, year) => (modelsOf(make) || []).filter((m) => !year || (+year >= m.from && +year <= m.to));

    /* ---------- the one vehicle on this page ---------- */
    // make/model hold a list name or OTHER; typedMake/typedModel hold what was typed; type and seats are asked only when needed
    const blank = () => ({ year: '', make: '', model: '', typedMake: '', typedModel: '', type: '', seats: '' });
    let S = blank();
    let mode = 'no'; // side-by-sides: 'no' hidden, 'yes' offered, 'only' nothing else

    const listed = () => (S.make && S.make !== OTHER && S.model && S.model !== OTHER ? modelsFor(S.make, S.year).find((m) => m.name === S.model) || null : null);
    const isRig = () => !!RIGS[S.make];
    const typing = () => S.make === OTHER || S.model === OTHER;
    const typeNow = () => { const m = listed(); return m ? m.type : isRig() && S.model === OTHER ? 'x' : S.type; };
    // seats matter for an SUV that came both ways, and for any SUV typed in by hand
    const asksSeats = () => typeNow() === 'm';

    // the finished vehicle, or null while something is still missing
    function get() {
        if (!S.year || !S.make) return null;
        const make = S.make === OTHER ? S.typedMake.trim() : S.make.replace(' (side-by-side)', '');
        const model = typing() ? S.typedModel.trim() : S.model.replace(/ \(.*\)$/, '');
        const type = typeNow();
        if (!make || !model || !type) return null;
        if (type === 'x' ? mode === 'no' : mode === 'only') return null;
        if (type === 'm' && !S.seats) return null;
        const large = type === 'l' || type === 'v' || type === 'f' || (type === 'm' && S.seats === '7');
        const kind = KIND[type];
        return {
            year: S.year, make, model, kind,
            label: [S.year, make, model].join(' '),
            size: large ? 1 : 0, // detailing price column: 0 small, 1 large
            tint: kind === 'car' ? 'sedan' : kind === 'truck' ? 'truck' : kind === 'sxs' ? 'sxs' : kind === 'van' ? 'van' : 'suv', // tint package; a van has none
            glass: type === 'v' ? '4' : '', // side windows behind the front doors, when every one of these has the same number
            text: kind === 'sxs' ? 'Side-by-side' : kind === 'car' ? 'Car' : kind === 'truck' ? 'Truck' : kind === 'van' ? 'Van' : 'SUV, ' + (large ? '7 or 8 seats' : '5 or 6 seats'),
        };
    }

    // match a saved or typed vehicle ("Chevy" "2500 HD Sierra") to the list; what cannot be matched stays as typed
    function resolve(v) {
        const out = blank();
        out.year = String(v.year || '').trim();
        if (!/^\d{4}$/.test(out.year) || +out.year < FIRST || +out.year > NOW + 1) out.year = '';
        const mk = key(v.make);
        if (!mk) return out;
        const all = { ...CARS, ...RIGS };
        out.make = Object.keys(all).find((n) => key(n) === mk) || ALIAS[mk] || '';
        // Ram trucks were badged Dodge until 2010 and people still say Dodge
        if (/^(dodge|dodgeram|ram)$/.test(mk) && /ram|1500|2500|3500|4500|5500/.test(mk + key(v.model))) out.make = out.year && +out.year < 2011 ? 'Dodge' : 'Ram';
        const md = key(v.model);
        if (!out.make) { out.make = OTHER; out.typedMake = String(v.make).trim(); out.typedModel = String(v.model || '').trim(); }
        else if (md) {
            const names = modelsFor(out.make, out.year).map((m) => m.name);
            const bare = md.replace(key(out.make), '');
            const nick = (NICK[out.make] || {})[md];
            const words = (n) => n.split(/ \/ | \(/)[0];
            const hit = nick || names.find((n) => key(n) === md)
                // "f350 powerstroke", "Golf 2-door", "Sahara Wrangler": the longest listed name found in what was typed
                || names.filter((n) => key(words(n)).length > 1 && (md.includes(key(words(n))) || bare === key(words(n)))).sort((a, b) => key(words(b)).length - key(words(a)).length)[0]
                // "f350" for "F-350 Super Duty", "2500 HD Sierra" for "Sierra 2500HD", "Ram 2500"
                || names.find((n) => { const a = key(n.replace(/ Super Duty/, '')); return a.length > 2 && md.includes(a); })
                || names.find((n) => { const d = n.match(/\d{4}/); return d && /^(Silverado|Sierra|Ram|\d)/.test(n) && md.includes(d[0]); });
            if (hit) out.model = hit;
            else { out.model = OTHER; out.typedModel = String(v.model).trim(); }
        }
        if (v.seats) out.seats = String(v.seats);
        if (v.type && 'ctmf'.includes(v.type)) out.type = v.type;
        return out;
    }

    /* ---------- the picker ---------- */
    const opts = (list, val, ph) => '<option value="">' + ph + '</option>' + list.map((o) => '<option' + (o === val ? ' selected' : '') + '>' + esc(o) + '</option>').join('');
    const seg = (name, list, val) => '<div class="lq-seg" role="group">' + list.map(([v, t]) => '<button type="button" class="lq-opt" data-vp-' + name + '="' + v + '" aria-pressed="' + (v === val) + '">' + t + '</button>').join('') + '</div>';
    let uid = 0;

    // a side-by-side cannot stay chosen where only cars are priced, and the other way around
    function fit() {
        const rig = isRig() || typeNow() === 'x';
        if ((mode === 'no' && rig) || (mode === 'only' && S.make && !rig)) S = Object.assign(blank(), { year: S.year });
    }

    // o.sxs: 'no' | 'yes' | 'only'. o.onChange(vehicle or null) runs after every change.
    function mount(el, o) {
        o = o || {};
        const id = 'vp' + (++uid) + '-';
        mode = o.sxs || 'no';
        fit();
        const years = [];
        for (let y = NOW + 1; y >= FIRST; y--) years.push(String(y));

        const pick = (name, label, inner, half) => '<div class="veh-f' + (half ? ' veh-f--half' : '') + '"><label class="lf-label" for="' + id + name + '">' + label + '</label>' + inner + '</div>';
        const select = (name, html, off) => '<select id="' + id + name + '" class="lf-input lf-select" data-vp="' + name + '" required' + (off ? ' disabled' : '') + '>' + html + '</select>';
        const input = (name, val, ph) => '<input id="' + id + name + '" type="text" class="lf-input" data-vp="' + name + '" value="' + esc(val) + '" placeholder="' + esc(ph) + '" maxlength="60" autocomplete="off" required>';

        function draw() {
            const cars = '<optgroup label="Cars, trucks and SUVs">' + Object.keys(CARS).map((m) => '<option' + (m === S.make ? ' selected' : '') + '>' + esc(m) + '</option>').join('') + '</optgroup>';
            const rigs = '<optgroup label="Side-by-sides">' + Object.keys(RIGS).map((m) => '<option' + (m === S.make ? ' selected' : '') + '>' + esc(m) + '</option>').join('') + '</optgroup>';
            const makes = '<option value="">Make</option>' + (mode === 'only' ? rigs : mode === 'yes' ? cars + rigs : cars) + '<option' + (S.make === OTHER ? ' selected' : '') + '>' + OTHER + '</option>';
            const models = S.make && S.make !== OTHER ? modelsFor(S.make, S.year).map((m) => m.name).concat(OTHER) : [];
            const askType = typing() && !isRig();
            const ty = S.type;
            const v = get();
            el.innerHTML = '<div class="veh-pick">'
                + pick('year', 'Year', select('year', opts(years, S.year, 'Year')), 1)
                + pick('make', 'Make', select('make', makes, !S.year), 1)
                + (S.make === OTHER ? pick('typedMake', 'Type the make', input('typedMake', S.typedMake, 'e.g. Freightliner')) : pick('model', 'Model', select('model', opts(models, S.model, S.make ? 'Model' : 'Pick the make first'), !S.make)))
                + (typing() ? pick('typedModel', 'Type the model', input('typedModel', S.typedModel, 'e.g. Cascadia')) : '')
                + (askType ? '<div class="veh-f"><p class="lf-label">What kind of vehicle is it?</p>' + seg('type', mode === 'only' ? [['x', 'Side-by-side']] : [['c', 'Car'], ['t', 'Truck'], ['m', 'SUV'], ['f', 'Van']].concat(mode === 'yes' ? [['x', 'Side-by-side']] : []), ty) + '</div>' : '')
                + (asksSeats() ? '<div class="veh-f"><p class="lf-label">How many seats does it have?</p>' + seg('seats', [['5', '5 or 6'], ['7', '7 or 8']], S.seats) + '</div>' : '')
                + '</div><p class="veh-result" aria-live="polite">' + result(v) + '</p>'
                + '<p class="veh-hint lf-msg" role="alert" hidden>Finish your vehicle to continue.</p>'
                + '<p class="lf-fine veh-text">Motorhome, heavy equipment or something unusual? <a href="sms:+12502619502">Text us</a> and we will price it.</p>';
        }
        const result = (v) => (v ? '<strong>' + esc(v.label) + '</strong> ' + esc(v.text) : '');

        function changed(redraw, focus) {
            if (redraw) {
                draw();
                const f = focus && el.querySelector(focus);
                if (f) f.focus({ preventScroll: true });
            } else el.querySelector('.veh-result').innerHTML = result(get());
            save();
            if (o.onChange) o.onChange(get());
        }

        el.addEventListener('change', (e) => {
            const n = e.target.dataset && e.target.dataset.vp;
            if (!n || e.target.tagName !== 'SELECT') return;
            S[n] = e.target.value;
            if (n === 'make') { S.model = ''; S.typedMake = ''; S.typedModel = ''; S.type = ''; S.seats = ''; }
            if (n === 'model') { S.typedModel = ''; S.type = ''; S.seats = ''; }
            // a new year can take the chosen model off the list
            if (n === 'year' && S.model && S.model !== OTHER && !listed()) { S.model = ''; S.seats = ''; }
            changed(true, '[data-vp="' + n + '"]');
        });
        el.addEventListener('input', (e) => {
            const n = e.target.dataset && e.target.dataset.vp;
            if (!n || e.target.tagName !== 'INPUT') return;
            S[n] = e.target.value;
            changed(false);
        });
        el.addEventListener('click', (e) => {
            const b = e.target.closest('[data-vp-type],[data-vp-seats]');
            if (!b) return;
            if (b.dataset.vpType) { S.type = b.dataset.vpType; S.seats = ''; changed(true, '[data-vp-type="' + S.type + '"]'); }
            else { S.seats = b.dataset.vpSeats; changed(true, '[data-vp-seats="' + S.seats + '"]'); }
        });

        draw();
        return {
            // offer or hide side-by-sides when the service changes
            setMode(m) {
                if (m === mode) return;
                mode = m;
                fit();
                draw();
                if (o.onChange) o.onChange(get());
            },
            // point at the first thing still missing
            nudge() {
                const h = el.querySelector('.veh-hint');
                if (h) h.hidden = false;
                const f = [...el.querySelectorAll('select, input')].find((c) => !c.value) || el.querySelector('.lq-opt') || el.querySelector('select');
                if (f) f.focus({ preventScroll: true });
            },
        };
    }

    // same record the forms already share for this visit (year, make, model), plus the answers needed to size it again
    function save() {
        const v = get();
        try {
            if (v) sessionStorage.setItem('labVehicle', JSON.stringify(record()));
        } catch (e) { /* storage unavailable */ }
    }
    function record() {
        const v = get();
        return v && { year: v.year, make: S.make === OTHER ? v.make : S.make, model: typing() ? v.model : S.model, seats: S.seats, type: typing() ? S.type : '' };
    }

    const read = (store, k) => { try { return JSON.parse(store.getItem(k) || 'null') || {}; } catch (e) { return {}; } };
    // start from what the customer already told us: this visit first, then their last request on this device
    (function () {
        const now = read(sessionStorage, 'labVehicle'), truck = read(sessionStorage, 'lab_active_vehicle'), last = read(localStorage, 'labCustomer').veh || {};
        const from = now.make ? now : truck.make ? truck : last.make ? last : null;
        if (from) S = resolve(from);
    })();

    // options for "how many side windows behind the front doors", shared by both tint tools
    const glassOptions = (val) => '<option value="">How many?</option>' + Array.from({ length: 13 }, (_, i) => '<option value="' + i + '"' + (String(i) === val ? ' selected' : '') + '>' + (i || 'None') + '</option>').join('');

    window.labVeh = { mount, get, record, resolve, glassOptions, prefilled: !!S.make };
})();
