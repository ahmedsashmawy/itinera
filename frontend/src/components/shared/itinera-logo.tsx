'use client';

import * as React from 'react';
import { cn } from '@/lib/utils';

/**
 * Itinera logo, inlined so it follows the theme. Geometry is generated from
 * docs/brand (see docs/brand/README.md); do not hand-edit the paths.
 *
 * tone="auto"  navy + orange on light, white + light orange in dark mode
 * tone="hero"  white + light orange, for the navy hero and photos
 *
 * animated     a little flight: the origin crouches, a traveller takes off and
 *              draws the dashed route behind it, lands in the ring, and the
 *              ring catches it with a spring and a ping. Plays on load and
 *              again when the enclosing link is hovered or keyboard-focused.
 *              Nothing moves under prefers-reduced-motion.
 */
type LogoProps = {
  variant?: 'wordmark' | 'mark';
  tone?: 'auto' | 'hero';
  className?: string;
  /** Accessible name. Pass `null` when a visible label already names the link. */
  title?: string | null;
  animated?: boolean;
};

const TONES = {
  auto: '[--logo-ink:var(--brand-ink)] [--logo-route:var(--brand-route)]',
  hero: '[--logo-ink:var(--hero-foreground)] [--logo-route:var(--route-on-hero)]',
} as const;

export const WORDMARK_ASPECT = 2.9695;

const LETTERS = 'M2693.1 862.7L2690.4 861.5L2688.4 860.0L2686.3 857.6L2685.2 855.4L2684.4 853.0L2684.1 849.9L2684.6 846.8L2685.6 844.4L2693.0 831.3L2703.6 815.7L2715.7 800.3L2724.4 790.6L2729.6 785.4L2740.0 776.2L2751.3 767.5L2763.5 759.5L2776.3 752.3L2790.7 745.3L2805.2 739.5L2813.8 736.8L2829.8 732.6L2839.2 730.7L2857.4 728.0L2876.7 726.4L2896.8 725.9L2909.8 726.1L2933.1 727.7L2956.2 731.0L2967.0 733.2L2986.6 738.7L2996.4 742.1L3006.3 746.2L3015.3 750.5L3031.5 759.8L3039.9 765.4L3054.1 776.7L3067.3 789.6L3079.0 803.7L3084.8 812.0L3094.4 828.2L3102.5 845.5L3109.2 864.0L3114.5 883.7L3118.4 904.6L3120.9 925.8L3121.6 937.2L3122.0 960.9L3119.1 1224.8L3118.2 1229.6L3115.9 1233.4L3114.1 1235.1L3111.3 1236.8L3108.9 1237.6L3106.2 1237.9L3008.8 1237.9L3005.8 1237.6L3002.9 1236.5L3000.3 1234.8L2998.1 1232.6L2996.8 1230.4L2995.6 1226.2L2994.9 1214.3L2992.9 1209.7L2990.2 1206.9L2988.1 1205.6L2985.7 1204.7L2982.0 1204.2L2978.2 1204.8L2974.8 1206.5L2961.6 1218.2L2951.9 1225.2L2945.9 1228.9L2935.0 1234.6L2928.9 1237.2L2915.4 1242.0L2902.4 1245.3L2894.8 1246.8L2887.3 1247.9L2872.5 1249.4L2855.7 1249.9L2841.5 1249.6L2827.3 1248.8L2813.2 1247.3L2800.7 1245.5L2788.5 1243.0L2776.4 1239.9L2764.3 1236.1L2754.3 1232.2L2744.3 1227.6L2734.4 1222.3L2724.6 1215.9L2716.8 1210.1L2709.1 1203.4L2701.0 1195.1L2695.1 1188.1L2689.4 1180.1L2684.1 1171.2L2679.1 1161.0L2675.5 1151.6L2672.7 1142.5L2670.0 1131.0L2668.3 1119.8L2667.3 1108.5L2667.0 1097.3L2667.4 1084.1L2668.6 1070.8L2670.3 1059.7L2672.8 1048.5L2676.2 1037.4L2680.7 1026.2L2685.0 1017.4L2690.4 1008.4L2696.9 999.4L2704.5 990.7L2712.3 983.2L2720.8 976.2L2730.0 969.7L2739.8 963.9L2750.3 958.5L2761.3 953.8L2772.9 949.6L2785.3 945.9L2798.0 942.9L2810.8 940.5L2824.9 938.5L2839.7 937.0L2854.8 936.2L2974.5 935.8L2977.1 935.3L2979.5 934.3L2981.7 932.8L2983.5 930.9L2984.9 928.7L2985.8 926.2L2986.3 922.3L2985.9 919.7L2982.7 907.9L2978.1 895.0L2975.6 889.2L2970.2 879.3L2963.3 869.3L2956.6 861.8L2952.5 858.2L2943.7 852.0L2933.7 847.2L2921.8 843.5L2910.5 841.6L2904.1 841.1L2896.7 840.9L2886.2 841.3L2876.6 842.4L2866.8 844.3L2852.1 848.9L2838.7 855.0L2826.3 863.0L2818.5 869.4L2811.6 876.1L2798.5 891.9L2794.7 894.3L2790.9 895.2L2788.3 895.2L2785.3 894.5ZM2898.4 1138.3L2908.2 1136.2L2917.7 1133.3L2926.9 1129.6L2935.8 1125.0L2944.1 1119.8L2952.3 1113.7L2959.4 1107.4L2966.0 1100.7L2971.9 1093.4L2979.3 1082.1L2983.7 1073.5L2988.2 1061.7L2990.4 1052.7L2991.1 1047.9L2991.1 1045.4L2989.5 1040.6L2986.3 1036.8L2983.0 1034.8L2978.1 1033.9L2906.3 1034.0L2886.8 1034.9L2869.5 1036.6L2861.7 1037.8L2848.4 1040.7L2836.0 1044.8L2831.0 1047.2L2823.4 1051.8L2819.0 1055.2L2813.5 1060.7L2808.6 1067.5L2805.0 1075.0L2802.8 1083.4L2802.0 1093.4L2802.7 1100.5L2803.4 1103.8L2805.2 1109.0L2809.2 1115.8L2815.5 1122.6L2821.6 1127.1L2829.5 1131.4L2841.1 1135.5L2850.5 1137.7L2861.2 1139.1L2877.8 1139.9L2888.2 1139.5ZM2411.8 748.7L2412.3 794.7L2413.6 798.4L2415.9 801.5L2418.0 803.1L2420.3 804.3L2424.1 805.2L2426.7 805.1L2429.2 804.5L2431.6 803.5L2433.7 801.9L2447.4 788.5L2454.1 782.8L2467.5 772.8L2482.5 763.6L2498.6 755.6L2506.7 752.1L2522.3 746.4L2539.2 741.7L2555.1 738.5L2563.9 737.3L2575.3 736.4L2578.0 736.5L2580.4 737.1L2583.7 738.9L2586.4 741.5L2588.2 744.8L2589.0 748.5L2589.0 850.9L2588.5 854.5L2587.0 857.9L2585.1 860.4L2582.0 862.6L2579.1 863.7L2558.8 865.1L2544.5 866.6L2530.3 868.7L2516.3 871.5L2502.3 874.9L2489.7 878.9L2483.0 881.4L2471.7 886.4L2460.8 892.3L2455.1 895.9L2446.0 902.7L2441.0 907.0L2433.3 914.8L2429.1 920.0L2425.8 924.6L2420.7 933.7L2418.1 939.8L2414.9 950.0L2413.5 956.7L2412.2 968.8L2412.0 1224.7L2411.3 1228.9L2409.2 1232.8L2407.5 1234.7L2404.8 1236.5L2401.8 1237.6L2399.1 1237.9L2293.2 1237.9L2289.6 1237.4L2286.1 1235.8L2282.8 1232.8L2280.7 1228.9L2280.0 1224.7L2280.0 751.1L2280.7 746.9L2282.4 743.4L2285.0 740.7L2288.4 738.8L2292.1 737.9L2398.8 737.9L2403.0 738.6L2405.9 739.9L2408.8 742.4L2410.9 745.7ZM1817.3 1022.9L1812.3 1023.9L1808.1 1026.7L1806.5 1028.6L1804.8 1032.1L1804.3 1037.2L1806.7 1047.0L1811.7 1060.6L1815.5 1068.2L1823.1 1080.1L1827.8 1086.0L1833.6 1092.3L1844.7 1102.1L1851.7 1107.3L1864.3 1115.1L1871.8 1118.9L1885.2 1124.4L1893.1 1126.8L1907.3 1130.0L1914.9 1131.0L1923.4 1131.7L1937.5 1131.8L1950.3 1130.8L1957.0 1129.9L1967.9 1127.6L1978.7 1124.2L1984.4 1121.9L1993.2 1117.4L1998.3 1114.2L2006.5 1108.1L2014.2 1101.3L2021.2 1094.0L2027.2 1086.6L2034.7 1075.9L2036.7 1074.3L2038.9 1073.1L2043.3 1072.1L2045.8 1072.3L2048.8 1073.1L2142.1 1109.5L2145.9 1111.7L2148.5 1114.6L2150.1 1118.2L2150.6 1122.1L2149.6 1126.6L2140.5 1141.8L2127.1 1160.2L2112.2 1177.0L2101.7 1187.2L2095.7 1192.5L2084.2 1201.6L2077.9 1206.0L2071.2 1210.4L2058.4 1217.9L2044.0 1225.1L2029.8 1231.0L2021.9 1233.9L2014.0 1236.5L1998.4 1240.8L1981.5 1244.4L1963.7 1247.1L1936.4 1249.4L1916.9 1249.9L1893.1 1249.0L1880.7 1247.7L1858.1 1244.0L1836.8 1238.6L1825.5 1234.9L1805.8 1226.8L1795.3 1221.5L1776.9 1210.7L1759.3 1198.3L1743.0 1184.3L1734.9 1176.2L1720.8 1160.2L1708.2 1143.1L1696.7 1124.2L1691.2 1113.7L1682.4 1093.6L1678.4 1082.3L1672.2 1060.7L1669.6 1048.7L1666.1 1025.6L1664.9 1012.7L1664.0 987.7L1664.9 963.0L1666.1 950.2L1669.8 927.0L1672.3 915.6L1675.3 904.5L1679.0 893.0L1687.1 872.4L1692.3 861.5L1703.2 842.4L1715.6 824.3L1729.5 807.4L1737.5 799.0L1753.5 784.4L1770.4 771.5L1789.2 759.6L1799.6 753.9L1809.7 749.1L1819.6 744.8L1830.2 740.8L1840.9 737.4L1852.7 734.2L1875.1 729.6L1898.8 726.8L1911.8 726.1L1934.7 726.1L1956.1 728.0L1976.8 731.8L1987.7 734.6L2007.5 741.3L2026.4 749.7L2045.3 760.3L2054.4 766.2L2063.1 772.5L2072.2 779.9L2087.7 794.4L2095.7 803.2L2109.6 820.4L2116.6 830.4L2128.9 850.7L2134.6 861.6L2139.9 872.9L2144.6 884.1L2149.0 896.1L2153.2 909.2L2156.6 921.9L2159.7 935.3L2162.2 948.8L2164.2 962.4L2165.9 976.9L2167.1 992.2L2167.8 1007.5L2167.6 1011.9L2166.5 1015.6L2164.3 1018.7L2161.2 1021.1L2158.3 1022.4L2154.6 1022.9ZM1812.4 908.2L1811.8 911.9L1812.1 914.5L1812.9 916.9L1814.8 920.2L1816.7 921.9L1819.9 923.9L1824.9 924.9L2010.8 924.8L2015.6 923.4L2018.6 921.2L2021.5 917.1L2022.6 912.3L2022.5 909.8L2021.5 905.9L2018.6 897.2L2014.9 889.2L2012.4 884.8L2008.0 878.4L2002.3 872.0L1995.9 865.8L1989.6 860.6L1982.9 856.0L1975.9 851.9L1968.6 848.4L1957.5 844.2L1949.6 841.8L1938.7 839.5L1930.8 838.4L1923.5 837.9L1913.1 838.1L1905.4 838.9L1894.5 840.7L1886.4 842.7L1874.7 846.3L1866.7 849.4L1859.1 853.1L1851.7 857.4L1844.7 862.2L1837.7 868.0L1831.3 874.1L1826.0 880.3L1822.9 884.5L1818.4 892.3L1815.0 900.1ZM1213.1 750.0L1215.5 774.4L1217.0 777.8L1220.5 781.4L1225.1 783.5L1227.6 783.8L1231.3 783.4L1235.8 781.2L1250.8 766.5L1256.3 761.9L1267.2 753.9L1273.7 749.7L1285.5 743.3L1299.1 737.3L1312.2 733.0L1319.4 731.1L1327.2 729.4L1341.3 727.2L1349.6 726.4L1364.7 725.9L1384.4 726.6L1402.8 728.6L1411.6 730.1L1427.7 734.0L1443.7 739.3L1459.1 746.2L1473.1 754.2L1486.1 763.8L1497.2 774.2L1502.7 780.2L1512.9 793.3L1522.0 808.1L1529.8 824.0L1533.6 833.4L1539.5 851.1L1542.2 861.6L1546.2 882.1L1547.9 893.6L1550.0 916.5L1551.0 942.0L1551.0 1224.7L1550.7 1227.7L1549.6 1230.7L1547.8 1233.3L1545.4 1235.5L1542.0 1237.2L1537.8 1237.9L1431.9 1237.9L1428.6 1237.4L1425.6 1236.2L1423.1 1234.3L1420.7 1231.2L1419.5 1228.3L1419.0 1224.7L1418.9 973.4L1418.3 958.0L1417.0 943.6L1415.1 930.4L1412.6 918.6L1410.9 912.6L1407.6 903.2L1401.0 889.6L1393.4 878.5L1388.2 872.7L1382.0 867.2L1378.1 864.4L1371.2 860.2L1363.8 856.8L1356.6 854.2L1343.6 851.2L1334.9 850.2L1326.2 849.9L1309.3 850.5L1301.5 851.5L1288.0 854.6L1280.4 857.3L1274.0 860.2L1268.0 863.5L1262.3 867.3L1252.6 875.4L1247.9 880.5L1243.4 886.0L1239.4 892.0L1235.7 898.4L1232.4 905.3L1229.5 912.5L1226.8 921.0L1223.1 937.0L1221.8 946.0L1220.2 965.9L1220.0 1224.7L1219.5 1228.3L1218.0 1231.8L1215.9 1234.3L1213.4 1236.2L1210.4 1237.4L1206.8 1237.9L1100.9 1237.9L1098.2 1237.6L1095.2 1236.5L1092.5 1234.7L1090.4 1232.3L1088.7 1228.9L1088.0 1224.7L1088.0 751.1L1088.5 747.5L1090.0 744.0L1092.5 741.1L1095.8 739.0L1100.1 737.9L1202.3 738.1L1205.9 739.3L1208.6 741.1L1210.8 743.5L1212.3 746.4ZM931.0 1224.7L930.1 1229.5L929.0 1231.8L927.4 1233.8L925.4 1235.5L923.2 1236.7L920.8 1237.6L918.1 1237.9L811.1 1237.8L807.4 1237.0L803.5 1234.7L801.0 1231.8L799.5 1228.3L799.0 1224.7L799.0 751.1L799.7 746.9L801.8 742.9L804.6 740.3L808.6 738.4L812.2 737.9L918.9 737.9L922.6 738.8L926.0 740.7L929.0 744.0L930.5 747.5L931.0 751.1ZM392.0 1091.7L391.7 860.4L391.0 857.9L389.0 854.7L387.2 852.8L385.1 851.4L381.5 850.1L323.1 849.8L320.6 849.4L317.6 848.2L315.5 846.7L313.4 844.3L311.7 840.9L311.0 836.7L311.0 751.1L311.3 748.1L312.1 745.7L313.8 742.9L316.0 740.7L318.8 739.0L321.8 738.1L380.2 737.8L383.9 736.9L386.2 735.7L389.0 733.1L390.5 731.0L391.7 727.4L392.0 724.8L392.0 594.8L392.3 592.1L393.4 589.1L394.8 586.9L397.0 584.7L401.0 582.6L405.2 581.9L510.8 581.9L513.8 582.2L516.2 583.0L519.5 585.1L521.6 587.4L523.3 590.9L524.0 594.0L524.0 724.8L524.6 728.6L525.5 731.0L527.0 733.1L528.8 734.9L532.1 736.9L534.5 737.6L537.1 737.9L637.5 738.0L641.8 739.3L644.0 740.7L645.8 742.4L648.1 746.2L649.0 751.1L649.0 837.0L648.7 839.7L647.9 842.1L646.2 844.8L644.5 846.7L640.6 849.0L636.1 849.9L535.8 849.9L532.1 850.9L528.8 852.8L527.0 854.7L525.0 857.9L524.3 860.4L524.0 862.9L524.0 1062.7L524.8 1077.6L526.5 1087.2L528.6 1094.5L531.7 1101.7L535.5 1108.1L538.4 1111.8L542.6 1116.1L548.3 1120.3L552.4 1122.5L559.2 1125.1L565.9 1126.8L570.7 1127.5L579.3 1127.9L586.1 1127.3L593.0 1125.9L599.2 1124.0L606.9 1120.9L615.5 1116.7L619.1 1115.8L621.6 1115.8L624.7 1116.4L627.0 1117.5L629.5 1119.4L632.3 1123.4L667.8 1199.9L668.6 1204.5L668.0 1208.4L666.3 1211.9L663.6 1214.8L650.9 1222.8L632.8 1232.3L613.8 1240.1L598.7 1244.8L584.1 1247.9L569.5 1249.6L560.2 1249.9L546.8 1249.6L533.7 1248.8L520.6 1247.2L509.4 1245.4L498.2 1242.8L486.6 1239.4L477.3 1236.0L467.7 1231.8L457.8 1226.5L449.5 1221.2L442.2 1215.7L434.1 1208.4L427.5 1201.5L421.8 1194.5L416.1 1186.5L411.1 1178.0L406.6 1169.0L402.8 1159.4L399.3 1148.8L396.7 1138.4L394.6 1127.4L393.2 1116.0L392.3 1104.1ZM183.8 737.9L188.6 738.8L190.9 739.9L192.9 741.5L194.6 743.4L195.9 745.7L196.7 748.1L197.0 750.8L197.0 1224.7L196.7 1227.7L195.0 1231.8L192.5 1234.7L188.6 1237.0L184.9 1237.8L78.2 1237.9L75.2 1237.6L71.1 1235.8L67.8 1232.8L65.7 1228.9L65.0 1224.7L65.0 751.1L65.3 748.1L67.0 744.0L69.5 741.1L72.8 739.0L77.1 737.9Z';

type Geometry = {
  viewBox: [number, number, number, number];
  /** Path the traveller flies; the route is revealed along it. */
  flight: string;
  ring: { cx: number; cy: number; r: number; width: number };
  head: number;
  trailWidth: number;
};

const GEOMETRY: Record<'wordmark' | 'mark', Geometry> = {
  wordmark: {
    viewBox: [39.9, 213.7, 3084.7, 1038.8],
    flight: 'M175.9 440.8A351.2 351.2 0 0 1 820.1 440.8',
    ring: { cx: 865, cy: 580.8, r: 78.5, width: 39.6 },
    head: 46,
    trailWidth: 26.4,
  },
  mark: {
    viewBox: [188.6, 360.4, 1326.8, 1326.8],
    flight: 'M960.0 1546.8A474.3 474.3 0 0 1 868.1 613.7',
    ring: { cx: 1024, cy: 600, r: 156.5, width: 68 },
    head: 66,
    trailWidth: 44,
  },
};

// ── Timeline ─────────────────────────────────────────────────────────────────
const CROUCH = 220; // origin squashes before take-off
const FLIGHT = 900; // traveller draws the route
const LANDING = 700; // ring catches it: spring + ping

const clamp01 = (n: number) => Math.min(1, Math.max(0, n));
const easeInOutCubic = (t: number) => (t < 0.5 ? 4 * t * t * t : 1 - (-2 * t + 2) ** 3 / 2);
const easeOutCubic = (t: number) => 1 - (1 - t) ** 3;
/** Damped spring that starts at 0, overshoots and settles back to 0. */
const springPop = (ms: number, amp: number) => amp * Math.exp(-ms / 150) * Math.sin(ms / 42);

function useLogoFlight(svgRef: React.RefObject<SVGSVGElement | null>, enabled: boolean) {
  React.useEffect(() => {
    const svg = svgRef.current;
    if (!enabled || !svg) return;
    const reduce = window.matchMedia('(prefers-reduced-motion: reduce)');
    const q = <T extends Element>(name: string) => svg.querySelector<T>(`[data-logo="${name}"]`);
    const trail = q<SVGPathElement>('trail');
    const flight = q<SVGPathElement>('flight');
    const head = q<SVGCircleElement>('head');
    const ring = q<SVGCircleElement>('ring');
    const ripple = q<SVGCircleElement>('ripple');
    const origin = q<SVGGraphicsElement>('origin');
    if (!trail || !flight || !head || !ring || !ripple || !origin) return;

    const length = flight.getTotalLength();
    const ringR = Number(ring.getAttribute('r'));
    const headR = Number(head.getAttribute('data-r'));
    let frame = 0;
    let running = false;

    const reset = () => {
      trail.style.strokeDashoffset = '0';
      head.style.opacity = '0';
      ripple.style.opacity = '0';
      ring.style.transform = '';
      origin.style.transform = '';
    };

    const play = (speed: number) => {
      if (running) return;
      if (reduce.matches) {
        reset();
        return;
      }
      running = true;
      const crouch = CROUCH * speed;
      const fly = FLIGHT * speed;
      const land = LANDING;
      const start = performance.now();

      const tick = (now: number) => {
        const t = now - start;

        // 1 · Origin crouches, then springs back as the traveller leaves.
        let sx = 1;
        let sy = 1;
        if (t < crouch) {
          const k = easeOutCubic(t / crouch);
          sx = 1 + 0.12 * k;
          sy = 1 - 0.14 * k;
        } else {
          const back = springPop(t - crouch + 40, 0.16);
          sx = 1 - back * 0.6;
          sy = 1 + back;
        }
        origin.style.transform = `scale(${sx.toFixed(4)}, ${sy.toFixed(4)})`;

        // 2 · Flight: the route is drawn behind the traveller.
        const p = easeInOutCubic(clamp01((t - crouch) / fly));
        trail.style.strokeDashoffset = String(1 - p);
        const point = flight.getPointAtLength(p * length);
        head.setAttribute('cx', point.x.toFixed(1));
        head.setAttribute('cy', point.y.toFixed(1));

        // 3 · Landing: the traveller shrinks into the ring, the ring springs, a ping spreads.
        const tl = t - crouch - fly;
        if (tl < 0) {
          head.style.opacity = t > crouch ? '1' : '0';
          head.setAttribute('r', String(headR * (0.6 + 0.4 * clamp01((t - crouch) / 140))));
        } else {
          const k = clamp01(tl / 140);
          head.setAttribute('r', String(headR * (1 - k)));
          head.style.opacity = k >= 1 ? '0' : '1';
          ring.style.transform = `scale(${(1 + springPop(tl, 0.26)).toFixed(4)})`;
          const pk = clamp01(tl / land);
          ripple.setAttribute('r', String(ringR * (1 + 0.95 * easeOutCubic(pk))));
          ripple.style.opacity = String(0.6 * (1 - pk) ** 1.5);
        }

        if (tl < land) {
          frame = requestAnimationFrame(tick);
        } else {
          running = false;
          reset();
        }
      };
      frame = requestAnimationFrame(tick);
    };

    // Before the first frame the route is hidden by CSS; play the intro.
    const intro = window.setTimeout(() => play(1), 180);
    if (reduce.matches) reset();

    const host = svg.closest('a, button');
    const onEnter = () => play(0.75);
    const onFocus = () => {
      if (host?.matches(':focus-visible')) play(0.75);
    };
    host?.addEventListener('pointerenter', onEnter);
    host?.addEventListener('focus', onFocus);
    return () => {
      window.clearTimeout(intro);
      cancelAnimationFrame(frame);
      host?.removeEventListener('pointerenter', onEnter);
      host?.removeEventListener('focus', onFocus);
      reset();
    };
  }, [svgRef, enabled]);
}

export function ItineraLogo({
  variant = 'wordmark',
  tone = 'auto',
  className,
  title = 'Itinera',
  animated = false,
}: LogoProps) {
  const svgRef = React.useRef<SVGSVGElement>(null);
  const maskId = `itinera-route-${React.useId().replace(/[^a-zA-Z0-9_-]/g, '')}`;
  useLogoFlight(svgRef, animated);

  const g = GEOMETRY[variant];
  const a11y = title === null ? { 'aria-hidden': true as const } : { role: 'img', 'aria-label': title };
  const route = 'stroke-[var(--logo-route)]';
  const [x, y, w, h] = g.viewBox;

  const routeShapes =
    variant === 'mark' ? (
      <>
        <path d="M960.0 1546.8A474.3 474.3 0 0 1 738.6 668.4" fill="none" className={route} strokeWidth="44" strokeLinecap="round" strokeDasharray="68.14 90.00" strokeDashoffset="129.05" />
        <path d="M819.4 629.1A474.3 474.3 0 0 1 868.1 613.7" fill="none" className={route} strokeWidth="44" strokeLinecap="round" />
      </>
    ) : (
      <path d="M175.9 440.8A351.2 351.2 0 0 1 820.1 440.8" fill="none" className={route} strokeWidth="26.4" strokeLinecap="round" strokeDasharray="51.7 75.55" />
    );

  const ring = (
    <circle
      data-logo="ring"
      cx={g.ring.cx}
      cy={g.ring.cy}
      r={g.ring.r}
      fill="none"
      className={cn('itinera-logo-pivot', route)}
      strokeWidth={g.ring.width}
    />
  );

  return (
    <svg
      ref={svgRef}
      viewBox={g.viewBox.join(' ')}
      className={cn(
        'itinera-logo shrink-0 overflow-visible',
        variant === 'mark' ? 'h-8 w-8' : 'h-7 w-auto',
        animated && 'itinera-logo-animated',
        TONES[tone],
        className,
      )}
      {...a11y}
    >
      {animated ? (
        <>
          <defs>
            <mask id={maskId} maskUnits="userSpaceOnUse" x={x - 200} y={y - 200} width={w + 400} height={h + 400}>
              <path
                data-logo="trail"
                d={g.flight}
                pathLength={1}
                fill="none"
                stroke="#fff"
                strokeWidth={g.trailWidth * 3}
                strokeLinecap="butt"
                strokeDasharray="1 1"
              />
            </mask>
          </defs>
          <path data-logo="flight" d={g.flight} fill="none" stroke="none" />
          <g mask={`url(#${maskId})`}>{routeShapes}</g>
          <circle data-logo="head" data-r={g.head} r={g.head} cx="0" cy="0" className="fill-[var(--logo-route)]" style={{ opacity: 0 }} />
          <circle data-logo="ripple" cx={g.ring.cx} cy={g.ring.cy} r={g.ring.r} fill="none" className={route} strokeWidth={g.ring.width * 0.5} style={{ opacity: 0 }} />
        </>
      ) : (
        routeShapes
      )}
      {variant === 'mark' ? (
        <>
          {ring}
          <rect data-logo="origin" x="886" y="900" width="275" height="738" rx="40" className="itinera-logo-pivot-base fill-[var(--logo-ink)]" />
        </>
      ) : (
        <>
          <path className="fill-[var(--logo-ink)]" fillRule="evenodd" d={LETTERS} />
          <circle data-logo="origin" cx="131.0" cy="580.8" r="88.4" className="itinera-logo-pivot-base fill-[var(--logo-route)]" />
          {ring}
        </>
      )}
    </svg>
  );
}
