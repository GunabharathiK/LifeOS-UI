import dashboard from '../modules/dashboard/module.js';
import career from '../modules/career/module.js';
import planner from '../modules/tasks/module.js';
import beauty from '../modules/beauty/module.js';
import food from '../modules/food/module.js';
import wardrobe from '../modules/wardrobe/module.js';
import night from '../modules/routines/module.js';
import habits from '../modules/habits/module.js';
import calendar from '../modules/calendar/module.js';
import shopping from '../modules/shopping/module.js';
import reports from '../modules/reports/module.js';
import finance from '../modules/finance/module.js';
import documents from '../modules/documents/module.js';
import files from '../modules/files/module.js';
import vault from '../modules/vault/module.js';
import settings from '../modules/settings/module.js';
import { registerModules } from '../shared/lib/module-registry.js';

/** Add a module here and it gets a sidebar entry and a route, in this order. `name` matches the server module name. */
export const MODULES = [dashboard, career, planner, beauty, food, wardrobe, night, habits, calendar, shopping, reports, finance, documents, files, vault];
export const SETTINGS = settings;
registerModules(MODULES);
