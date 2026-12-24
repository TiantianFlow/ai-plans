import { loadSiteCatalog } from "../dataset";
import { IndexView } from "./compute";
import { latest, toDay } from "./dates";
import { loadSiteData } from "./load";

const catalog = loadSiteCatalog();
export const fixture = catalog.fixture;
export const site = loadSiteData(catalog.path, {
  fixture: catalog.fixture,
  indexProducts: catalog.products.map((item) => item.id),
});
export const index = new IndexView(catalog, site);
/** The newest day any number on the site was checked. */
export const dataDay = latest([
  ...catalog.evidence.map((item) => toDay(item.checked_on)),
  ...site.products.flatMap((item) => item.snapshots.map((snapshot) => snapshot.checked_on)),
  ...site.speed.map((item) => item.week_ending),
]);
