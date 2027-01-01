import { useI18n } from 'vue-i18n';

/** What the person reads for a program: browsers all call themselves "Mozilla", some programs nothing at all. */
export function useProgramName() {
  const { t } = useI18n();
  const names: Record<string, string> = { Mozilla: 'remote-api.programs.browser', unknown: 'remote-api.programs.unknown' };
  return (program: string) => (names[program] ? t(names[program]) : program);
}
