export function buildGroceryListRows(lists, collapsedIds, categories, sortItems) {
    const collapsed = new Set(collapsedIds);
    return lists.flatMap((list) => {
        const rows = [{type: 'header', key: `header:${list.id}`, list}];
        if (collapsed.has(list.id)) return rows;
        const items = sortItems(categories.length ? list.items.filter((item) => categories.includes(item.category)) : list.items);
        if (!items.length) rows.push({type: 'empty', key: `empty:${list.id}`, list});
        else items.forEach((item) => rows.push({type: 'item', key: `item:${list.id}:${item.id}`, list, item}));
        rows[rows.length - 1].last = true;
        return rows;
    });
}
