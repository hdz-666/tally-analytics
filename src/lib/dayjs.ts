import dayjs from "dayjs";

// @ant-design/pro-components (the side menu's ProLayout) sets dayjs's
// *global* locale on mount, falling back to "zh-cn" when it can't read antd's
// locale — which turned month labels into "1月 17". The app is English-only,
// so pin the global locale: switching is ignored, while locale files can
// still register themselves (isLocal = true) for per-instance use.
const setLocale = dayjs.locale.bind(dayjs);

dayjs.locale = ((preset?: string | ILocale, object?: Partial<ILocale>, isLocal?: boolean) =>
  isLocal ? setLocale(preset, object, true) : setLocale("en")) as typeof dayjs.locale;

dayjs.locale("en");

export default dayjs;
