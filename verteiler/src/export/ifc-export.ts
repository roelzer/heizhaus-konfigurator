/**
 * IFC4 (ISO 10303-21) aus dem Aufbau: je Körper ein Element (Rohr, Armatur, Pumpe, Messgerät, Gestell) mit
 * extrudiertem Rechteck- oder Kreisprofil. Einheit mm. Rein (für Einzelplatz ohne Server).
 */
import type { Aufbau, Koerper } from '../kern/aufbau';
import { exportKoerper, huelle } from '../kern/aufbau';
import type { Verteiler } from '../kern/modell';

const KLASSE: Record<string, string> = {
  vorlauf: 'IFCPIPESEGMENT', ruecklauf: 'IFCPIPESEGMENT', flansch: 'IFCPIPEFITTING', armatur: 'IFCVALVE', pumpe: 'IFCPUMP', motor: 'IFCPUMP',
  messgeraet: 'IFCFLOWMETER', gestell: 'IFCMEMBER', daemmung: 'IFCCOVERING', weiche: 'IFCTANK',
};

/** IFC-Zeichenkette: ' verdoppeln, Nicht-ASCII als \X2\-Kodierung */
export function ifcText(t: string): string {
  let r = '';
  for (const ch of t.slice(0, 200)) {
    const c = ch.codePointAt(0)!;
    if (ch === "'") r += "''";
    else if (ch === '\\') r += '\\\\';
    else if (c >= 0x20 && c <= 0x7e) r += ch;
    else if (c <= 0xffff) r += `\\X2\\${c.toString(16).toUpperCase().padStart(4, '0')}\\X0\\`;
  }
  return `'${r}'`;
}

const GUID_ZEICHEN = '0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz_$';
/** 22-stellige IFC-GlobalId aus 128 Zufallsbits (Kodierung nach IFC: erstes Zeichen 2 Bit, dann 21 × 6 Bit).
 *  Zufällig statt reproduzierbar: Zwei Exporte im selben BIM-Modell dürfen keine GlobalId teilen. */
export function ifcGuid(): string {
  const b = new Uint8Array(16);
  crypto.getRandomValues(b);
  let n = 0n;
  for (const x of b) n = (n << 8n) | BigInt(x);
  let s = '';
  for (let i = 0; i < 22; i++) {
    s = GUID_ZEICHEN[Number(n & 63n)] + s;
    n >>= 6n;
  }
  return s;
}

const f = (x: number) => { const r = Math.round(x * 1000) / 1000; return Number.isInteger(r) ? `${r}.` : String(r); };

export function erzeugeIfc(v: Verteiler, a: Aufbau, projekt: string, zeitpunkt = new Date()): string {
  const z: string[] = [];
  let id = 0;
  const neu = (s: string) => { id += 1; z.push(`#${id}=${s};`); return `#${id}`; };
  const vergeben = new Set<string>();
  const guid = () => { let g = ifcGuid(); while (vergeben.has(g)) g = ifcGuid(); vergeben.add(g); return g; };

  const person = neu(`IFCPERSON($,$,'',$,$,$,$,$)`);
  const org = neu(`IFCORGANIZATION($,'ENERPIPE',$,$,$)`);
  const po = neu(`IFCPERSONANDORGANIZATION(${person},${org},$)`);
  const app = neu(`IFCAPPLICATION(${org},'0.1','Verteiler-Konfigurator','VK')`);
  const hist = neu(`IFCOWNERHISTORY(${po},${app},$,.ADDED.,$,$,$,${Math.floor(zeitpunkt.getTime() / 1000)})`);
  const mm = neu(`IFCSIUNIT(*,.LENGTHUNIT.,.MILLI.,.METRE.)`);
  const m2 = neu(`IFCSIUNIT(*,.AREAUNIT.,$,.SQUARE_METRE.)`);
  const m3 = neu(`IFCSIUNIT(*,.VOLUMEUNIT.,$,.CUBIC_METRE.)`);
  const rad = neu(`IFCSIUNIT(*,.PLANEANGLEUNIT.,$,.RADIAN.)`);
  const einheiten = neu(`IFCUNITASSIGNMENT((${mm},${m2},${m3},${rad}))`);
  const ursprung = neu(`IFCCARTESIANPOINT((0.,0.,0.))`);
  const zAchse = neu(`IFCDIRECTION((0.,0.,1.))`);
  const xAchse = neu(`IFCDIRECTION((1.,0.,0.))`);
  const welt = neu(`IFCAXIS2PLACEMENT3D(${ursprung},${zAchse},${xAchse})`);
  const kontext = neu(`IFCGEOMETRICREPRESENTATIONCONTEXT($,'Model',3,1.E-05,${welt},$)`);
  const body = neu(`IFCGEOMETRICREPRESENTATIONSUBCONTEXT('Body','Model',*,*,*,*,${kontext},$,.MODEL_VIEW.,$)`);
  const proj = neu(`IFCPROJECT('${guid()}',${hist},${ifcText(projekt)},$,$,$,$,(${kontext}),${einheiten})`);
  const lp = (rel: string | null) => neu(`IFCLOCALPLACEMENT(${rel ?? '$'},${welt})`);
  const pSite = lp(null);
  const site = neu(`IFCSITE('${guid()}',${hist},${ifcText('Grundstück')},$,$,${pSite},$,$,.ELEMENT.,$,$,$,$,$)`);
  const pBau = lp(pSite);
  const bau = neu(`IFCBUILDING('${guid()}',${hist},${ifcText('Gebäude')},$,$,${pBau},$,$,.ELEMENT.,$,$,$)`);
  const pGes = lp(pBau);
  const ges = neu(`IFCBUILDINGSTOREY('${guid()}',${hist},'Heizraum',$,$,${pGes},$,$,.ELEMENT.,0.)`);
  neu(`IFCRELAGGREGATES('${guid()}',${hist},$,$,${proj},(${site}))`);
  neu(`IFCRELAGGREGATES('${guid()}',${hist},$,$,${site},(${bau}))`);
  neu(`IFCRELAGGREGATES('${guid()}',${hist},$,$,${bau},(${ges}))`);

  const namen = new Map<string, string>([['sammler-vl', 'Sammler Vorlauf'], ['sammler-rl', 'Sammler Rücklauf'], ['gestell', 'Gestell'], ['zubehoer', 'Zubehör'], ['weiche', 'Hydraulische Weiche']]);
  for (const ab of v.abgaenge) namen.set(ab.id, ab.name);
  // Szene (y oben) → IFC (z oben): (x, y, z) → (x, −z, y)
  const pt = (p: [number, number, number]) => `(${f(p[0])},${f(-p[2])},${f(p[1])})`;
  const richtung: Record<'x' | 'y' | 'z', string> = { x: '(1.,0.,0.)', y: '(0.,0.,1.)', z: '(0.,-1.,0.)' };
  const senkrecht: Record<'x' | 'y' | 'z', string> = { x: '(0.,1.,0.)', y: '(1.,0.,0.)', z: '(1.,0.,0.)' };

  const elemente: string[] = [];
  exportKoerper(a.koerper).forEach((k: Koerper) => {
    if (k.rolle === 'daemmung') return;
    let profil: string, tiefe: number, achse: 'x' | 'y' | 'z';
    if (k.art === 'zylinder') {
      profil = neu(`IFCCIRCLEPROFILEDEF(.AREA.,$,$,${f(k.durchmesser_mm / 2)})`);
      tiefe = k.laenge_mm; achse = k.achse;
    } else {
      const g3 = huelle(k);
      // Quader: entlang y extrudieren, Profil in x/z
      profil = neu(`IFCRECTANGLEPROFILEDEF(.AREA.,$,$,${f(g3[0])},${f(g3[2])})`);
      tiefe = g3[1]; achse = 'y';
    }
    if (!(tiefe > 0)) return;
    const start: [number, number, number] = [...k.mitte];
    const i = achse === 'x' ? 0 : achse === 'y' ? 1 : 2;
    start[i] -= tiefe / 2;
    const p0 = neu(`IFCCARTESIANPOINT(${pt(start)})`);
    const d1 = neu(`IFCDIRECTION(${richtung[achse]})`);
    const d2 = neu(`IFCDIRECTION(${senkrecht[achse]})`);
    const lage = neu(`IFCAXIS2PLACEMENT3D(${p0},${d1},${d2})`);
    const ext = neu(`IFCDIRECTION((0.,0.,1.))`);
    const solid = neu(`IFCEXTRUDEDAREASOLID(${profil},${lage},${ext},${f(tiefe)})`);
    const rep = neu(`IFCSHAPEREPRESENTATION(${body},'Body','SweptSolid',(${solid}))`);
    const form = neu(`IFCPRODUCTDEFINITIONSHAPE($,$,(${rep}))`);
    const pl = lp(pGes);
    const name = `${namen.get(k.bauteil) ?? k.bauteil} – ${k.rolle}`;
    const klasse = KLASSE[k.rolle] ?? 'IFCBUILDINGELEMENTPROXY';
    const typ = klasse === 'IFCMEMBER' ? '.POST.' : klasse === 'IFCBUILDINGELEMENTPROXY' ? '.NOTDEFINED.' : '.NOTDEFINED.';
    elemente.push(neu(`${klasse}('${guid()}',${hist},${ifcText(name)},$,$,${pl},${form},$,${typ})`));
  });
  if (elemente.length) neu(`IFCRELCONTAINEDINSPATIALSTRUCTURE('${guid()}',${hist},$,$,(${elemente.join(',')}),${ges})`);

  const zeit = zeitpunkt.toISOString().slice(0, 19);
  return [
    'ISO-10303-21;', 'HEADER;', "FILE_DESCRIPTION(('ViewDefinition [ReferenceView_V1.2]'),'2;1');",
    `FILE_NAME(${ifcText(`${v.name}.ifc`)},'${zeit}',(''),('ENERPIPE'),'Verteiler-Konfigurator','Verteiler-Konfigurator','');`,
    "FILE_SCHEMA(('IFC4'));", 'ENDSEC;', 'DATA;', ...z, 'ENDSEC;', 'END-ISO-10303-21;', '',
  ].join('\n');
}
