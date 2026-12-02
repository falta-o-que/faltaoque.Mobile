import {readDatabase, updateDatabase, getColorId, resolveColor} from '../storage/localDatabase';

function remotePantryRow(database, existingPantry, pantry) {
    const location = pantry.location ?? null;
    const hasLocationName = Object.prototype.hasOwnProperty.call(pantry, 'locationName');
    const locationName = !location ? null : hasLocationName ? pantry.locationName?.trim() || null : existingPantry?.location === location ? existingPantry.location_name : null;

    return {
        ...(existingPantry ?? {id: pantry.id, share_invite_id: null}),
        title: pantry.name,
        location,
        location_name: locationName,
        color_id: getColorId(database, pantry.color),
    };
}

export async function listPantriesByAccountId(accountId) {
    const database = await readDatabase();
    const pantryIds = new Set(database.users_pantries.filter((row) => row.user_id === accountId).map((row) => row.pantry_id));
    const purchasePantries = new Map(database.purchases.map((purchase) => [purchase.id, purchase.pantry_id]));
    const productCounts = new Map();
    for (const product of database.pantry_products) {
        const pantryId = purchasePantries.get(product.purchase_id);
        if (!product.is_deleted && product.is_in_pantry && pantryIds.has(pantryId)) {
            productCounts.set(pantryId, (productCounts.get(pantryId) ?? 0) + 1);
        }
    }
    const listCounts = new Map();
    for (const list of database.grocery_lists) {
        if (list.is_active && pantryIds.has(list.pantry_id)) listCounts.set(list.pantry_id, (listCounts.get(list.pantry_id) ?? 0) + 1);
    }
    return database.pantries.filter((row) => pantryIds.has(row.id)).map((pantry) => ({
        id: pantry.id,
        accountId,
        name: pantry.title,
        location: pantry.location,
        locationName: pantry.location_name,
        color: resolveColor(database, pantry.color_id)?.hex_code,
        productCount: productCounts.get(pantry.id) ?? 0,
        shoppingListCount: listCounts.get(pantry.id) ?? 0,
    }));
}

export async function createPantry(pantry) {
    await updateDatabase((database) => ({
        ...database, pantries: [...database.pantries, {
            id: pantry.id,
            title: pantry.name,
            location: pantry.location ?? null,
            location_name: pantry.locationName ?? null,
            color_id: getColorId(database, pantry.color),
            share_invite_id: null,
        }], users_pantries: [...database.users_pantries, {user_id: pantry.accountId, pantry_id: pantry.id}],
    }));
    return pantry;
}

export async function syncRemotePantries({accountId, pantries}) {
    await updateDatabase((database) => {
        const remotePantries = new Map(pantries.map((pantry) => [pantry.id, pantry]));
        const existingPantries = new Map(database.pantries.map((pantry) => [pantry.id, pantry]));
        const accountPantryIds = new Set(database.users_pantries.filter((row) => row.user_id === accountId).map((row) => row.pantry_id));
        const pantryIdsOwnedByAnotherAccount = new Set(database.users_pantries.filter((row) => row.user_id !== accountId).map((row) => row.pantry_id));
        if ([...remotePantries.keys()].some((pantryId) => existingPantries.has(pantryId) && !accountPantryIds.has(pantryId) && pantryIdsOwnedByAnotherAccount.has(pantryId))) {
            throw new Error('PANTRY_LOCAL_OWNERSHIP_CONFLICT');
        }
        const syncedPantries = database.pantries.map((pantry) => {
            const remotePantry = remotePantries.get(pantry.id);
            return remotePantry ? remotePantryRow(database, pantry, remotePantry) : pantry;
        });

        for (const pantry of remotePantries.values()) {
            if (!existingPantries.has(pantry.id)) syncedPantries.push(remotePantryRow(database, null, pantry));
        }

        const memberships = new Set(database.users_pantries.map((row) => JSON.stringify([row.user_id, row.pantry_id])));
        const usersPantries = [...database.users_pantries];
        for (const pantryId of remotePantries.keys()) {
            const membership = JSON.stringify([accountId, pantryId]);
            if (!memberships.has(membership)) usersPantries.push({user_id: accountId, pantry_id: pantryId});
        }

        return {...database, pantries: syncedPantries, users_pantries: usersPantries};
    });
}

export async function upsertRemotePantry({accountId, pantry}) {
    await syncRemotePantries({accountId, pantries: [pantry]});
    return pantry;
}

export async function updatePantry({accountId, pantryId, name, color, location, locationName}) {
    let updatedPantry;
    await updateDatabase((database) => {
        const isMember = database.users_pantries.some((row) => row.user_id === accountId && row.pantry_id === pantryId);
        if (!isMember) throw new Error('Esta despensa não está disponível para sua conta.');
        const pantries = database.pantries.map((pantry) => {
            if (pantry.id !== pantryId) return pantry;
            updatedPantry = {
                ...pantry,
                title: name,
                color_id: getColorId(database, color),
                location: location ?? null,
                location_name: location ? locationName?.trim() || null : null,
            };
            return updatedPantry;
        });
        return {...database, pantries};
    });
    return updatedPantry;
}

export async function deletePantryById({accountId, pantryId}) {
    await updateDatabase((database) => {
        const isMember = database.users_pantries.some((row) => row.user_id === accountId && row.pantry_id === pantryId);
        if (!isMember) throw new Error('Esta despensa não está disponível para sua conta.');

        const removedPurchaseIds = new Set(database.purchases.filter((row) => row.pantry_id === pantryId).map((row) => row.id));
        const removedListIds = new Set(database.grocery_lists.filter((row) => row.pantry_id === pantryId).map((row) => row.id));
        const pantry = database.pantries.find((row) => row.id === pantryId);
        const removedInviteId = pantry?.share_invite_id;
        const purchases = database.purchases.filter((row) => !removedPurchaseIds.has(row.id));
        const groceryLists = database.grocery_lists.filter((row) => !removedListIds.has(row.id));
        const markets = database.markets.filter((market) => purchases.some((purchase) => purchase.market_id === market.id) || groceryLists.some((list) => list.market_id === market.id));

        return {
            ...database,
            pantries: database.pantries.filter((row) => row.id !== pantryId),
            users_pantries: database.users_pantries.filter((row) => row.pantry_id !== pantryId),
            pantries_invites: removedInviteId != null && !database.pantries.some((row) => row.id !== pantryId && row.share_invite_id === removedInviteId) ? database.pantries_invites.filter((row) => row.id !== removedInviteId) : database.pantries_invites,
            purchases,
            pantry_products: database.pantry_products.filter((row) => !removedPurchaseIds.has(row.purchase_id)),
            grocery_lists: groceryLists,
            grocery_list_products: database.grocery_list_products.filter((row) => !removedListIds.has(row.grocery_list_id)),
            markets,
        };
    });
}
