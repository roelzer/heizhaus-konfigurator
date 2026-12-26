/**
 * Dateifilter für den Auswahldialog. Handys kennen Endungen wie .dxf oder .ifc nicht und zeigen solche Dateien
 * ausgegraut; dort gibt es deshalb keinen Filter. Ob die Datei passt, prüft die App nach der Auswahl ohnehin.
 */
export function dateiFilter(endungen: string, grob = typeof matchMedia === 'function' && matchMedia('(any-pointer: coarse)').matches && !matchMedia('(any-pointer: fine)').matches): string | undefined {
  return grob ? undefined : endungen;
}
