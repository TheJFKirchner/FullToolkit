// What a section's frame tells the items inside it: its title as the reader sees it (the live headline sentence),
// so a chart can describe itself to a screen reader from its title and basis line (Src/Components/Item.jsx).
import { createContext } from 'react';

export const SectionContext = createContext({ title: '', id: '' });
