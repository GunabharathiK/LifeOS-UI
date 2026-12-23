

export const MEALS = [['breakfast', 'Breakfast'], ['lunch', 'Lunch'], ['snacks', 'Evening snacks'], ['dinner', 'Dinner']];

export const amount = (q, unit) => (q === null ? '' : `${q}${unit ? ` ${unit}` : ''}`);
