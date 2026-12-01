import {listDashboardRecords} from '../repositories/dashboardRepository';
import {buildDashboard, getDashboardFilters} from '../domain/dashboardAnalytics';
import {syncRemoteInventory} from './remoteInventoryService';

export async function loadDashboard(accountId, pantryId) {
    await syncRemoteInventory(accountId, pantryId);
    const {purchases} = await listDashboardRecords(accountId, pantryId);
    return {records: purchases, filters: getDashboardFilters(purchases)};
}

export {buildDashboard};
