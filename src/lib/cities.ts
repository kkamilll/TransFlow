import type { LatLng } from '@/types/fleet';

/** Built-in coordinates for common PL/EU logistics hubs — resolved locally, no external request. */
const CITIES: Record<string, LatLng> = {
  warszawa: [52.2297, 21.0122], krakow: [50.0647, 19.945], lodz: [51.7592, 19.456], wroclaw: [51.1079, 17.0385],
  poznan: [52.4064, 16.9252], gdansk: [54.352, 18.6466], gdynia: [54.5189, 18.5305], szczecin: [53.4285, 14.5528],
  bydgoszcz: [53.1235, 18.0084], lublin: [51.2465, 22.5684], bialystok: [53.1325, 23.1688], katowice: [50.2649, 19.0238],
  gliwice: [50.2945, 18.6714], czestochowa: [50.8118, 19.1203], radom: [51.4027, 21.1471], torun: [53.0138, 18.5984],
  kielce: [50.8661, 20.6286], rzeszow: [50.0412, 21.9991], olsztyn: [53.7784, 20.4801], opole: [50.6751, 17.9213],
  'zielona gora': [51.9356, 15.5062], 'gorzow wielkopolski': [52.7368, 15.2288], legnica: [51.207, 16.1553],
  'bielsko-biala': [49.8224, 19.0584], plock: [52.5463, 19.7065], kalisz: [51.7611, 18.0911], koszalin: [54.1944, 16.1722],
  slupsk: [54.4641, 17.0285], 'nowy sacz': [49.6175, 20.7153], swiecko: [52.3122, 14.6036], strykow: [51.9, 19.6],
  berlin: [52.52, 13.405], hamburg: [53.5511, 9.9937], monachium: [48.1351, 11.582], munchen: [48.1351, 11.582],
  stuttgart: [48.7758, 9.1829], frankfurt: [50.1109, 8.6821], kolonia: [50.9375, 6.9603], koln: [50.9375, 6.9603],
  dusseldorf: [51.2277, 6.7735], lipsk: [51.3397, 12.3731], leipzig: [51.3397, 12.3731], drezno: [51.0504, 13.7373],
  dresden: [51.0504, 13.7373], hanower: [52.3759, 9.732], hannover: [52.3759, 9.732], norymberga: [49.4521, 11.0767],
  nurnberg: [49.4521, 11.0767], bremen: [53.0793, 8.8017], dortmund: [51.5136, 7.4653], duisburg: [51.4344, 6.7623],
  rotterdam: [51.9244, 4.4777], amsterdam: [52.3676, 4.9041], venlo: [51.3704, 6.1724], eindhoven: [51.4416, 5.4697],
  antwerpia: [51.2194, 4.4025], antwerpen: [51.2194, 4.4025], bruksela: [50.8503, 4.3517], brussels: [50.8503, 4.3517],
  paryz: [48.8566, 2.3522], paris: [48.8566, 2.3522], lyon: [45.764, 4.8357], lille: [50.6292, 3.0573],
  praga: [50.0755, 14.4378], praha: [50.0755, 14.4378], brno: [49.1951, 16.6068], ostrawa: [49.8209, 18.2625],
  ostrava: [49.8209, 18.2625], bratyslawa: [48.1486, 17.1077], bratislava: [48.1486, 17.1077], zilina: [49.2231, 18.7394],
  wieden: [48.2082, 16.3738], wien: [48.2082, 16.3738], linz: [48.3069, 14.2858], budapeszt: [47.4979, 19.0402],
  budapest: [47.4979, 19.0402], mediolan: [45.4642, 9.19], milano: [45.4642, 9.19], werona: [45.4384, 10.9916],
  verona: [45.4384, 10.9916], madryt: [40.4168, -3.7038], madrid: [40.4168, -3.7038], barcelona: [41.3874, 2.1686],
  kopenhaga: [55.6761, 12.5683], copenhagen: [55.6761, 12.5683], sztokholm: [59.3293, 18.0686], wilno: [54.6872, 25.2797],
  vilnius: [54.6872, 25.2797], kowno: [54.8985, 23.9036], kaunas: [54.8985, 23.9036], ryga: [56.9496, 24.1052],
  riga: [56.9496, 24.1052], lwow: [49.8397, 24.0297], lviv: [49.8397, 24.0297], kijow: [50.4501, 30.5234],
  londyn: [51.5072, -0.1276], london: [51.5072, -0.1276], zurych: [47.3769, 8.5417], zurich: [47.3769, 8.5417],
};

export const normalizePlace = (place: string) =>
  place
    .split(',')[0]
    .toLowerCase()
    .replace(/ł/g, 'l')
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/\d{2}-\d{3}/g, '')
    .trim();

export function lookupCity(place: string | undefined): LatLng | null {
  if (!place) return null;
  return CITIES[normalizePlace(place)] ?? null;
}
