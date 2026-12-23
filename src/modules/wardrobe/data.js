

export const CATEGORIES = [['shirt', 'Shirts'], ['tshirt', 'T-shirts'], ['trousers', 'Trousers'], ['jeans', 'Jeans'], ['shoes', 'Shoes'], ['watch', 'Watches'], ['accessory', 'Accessories'], ['other', 'Other']];

export const OCCASIONS = [['everyday', 'Everyday'], ['work', 'Work'], ['interview', 'Interview'], ['occasion', 'Special occasion']];

export const occasion = (v) => OCCASIONS.find(([k]) => k === v)[1];
