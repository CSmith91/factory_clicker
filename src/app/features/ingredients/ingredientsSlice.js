import { createSlice } from '@reduxjs/toolkit';
import { testMode } from '../../../config';

export const ingredientsSlice = createSlice({
    name: 'ingredients',
    // Only what changes during play. Definitions (cost, craftTime, group, machine stats...) are in src/data/items.js
    // idleCount (machines only) = how many you own that aren't placed anywhere yet.
    initialState: {
        "Transport Belt":         { count: 0, unlocked: testMode },
        "Fast Transport Belt":    { count: 0, unlocked: testMode },
        "Express Transport Belt": { count: 0, unlocked: testMode },
        "Burner Inserter":        { count: 0, unlocked: testMode, idleCount: 0 },
        "Inserter":               { count: 0, unlocked: testMode, idleCount: 0 },
        "Long Inserter":          { count: 0, unlocked: testMode, idleCount: 0 },
        "Fast Inserter":          { count: 0, unlocked: testMode, idleCount: 0 },
        "Filter Inserter":        { count: 0, unlocked: testMode, idleCount: 0 },
        "Stack Inserter":         { count: 0, unlocked: testMode, idleCount: 0 },
        "Stack Filter Inserter":  { count: 0, unlocked: testMode, idleCount: 0 },
        "Small Electric Pole":    { count: 0, unlocked: testMode },
        "Pipe":                   { count: 0, unlocked: testMode },
        "Pipe Lane":              { count: 0, unlocked: testMode, idleCount: 0 },
        "Pole Lane":              { count: 0, unlocked: testMode, idleCount: 0 },
        "Radar":                  { count: 0, unlocked: testMode },
        "Firearm Magazine":       { count: 0, unlocked: testMode },
        "Shotgun Shells":         { count: 0, unlocked: testMode },
        "Pistol":                 { count: 0, unlocked: testMode, idleCount: 0 },
        "Submachine Gun":         { count: 0, unlocked: testMode, idleCount: 0 },
        "Shotgun":                { count: 0, unlocked: testMode, idleCount: 0 },
        "Light Armour":           { count: 0, unlocked: testMode, idleCount: 0 },
        "Heavy Armour":           { count: 0, unlocked: testMode, idleCount: 0 },
        "Gun Turret":             { count: 0, unlocked: testMode, idleCount: 0 },
        "Stone Wall":             { count: 0, unlocked: testMode, idleCount: 0 },
        "Repair Pack":            { count: 0, unlocked: testMode },
        "Boiler":                 { count: 0, unlocked: testMode, idleCount: 0 },
        "Steam Engine":           { count: 0, unlocked: testMode, idleCount: 0 },
        "Burner Drill":           { count: 0, unlocked: testMode, idleCount: 0 },
        "Electric Drill":         { count: 0, unlocked: testMode, idleCount: 0 },
        "Offshore Pump":          { count: 0, unlocked: testMode, idleCount: 0 },
        "Stone Furnace":          { count: 0, unlocked: testMode, idleCount: 0 },
        "Steel Furnace":          { count: 0, unlocked: testMode, idleCount: 0 },
        "Electric Furnace":       { count: 0, unlocked: testMode, idleCount: 0 },
        "Assembling Machine 1":   { count: 0, unlocked: testMode, idleCount: 0 },
        "Lab":                    { count: 0, unlocked: testMode, idleCount: 0 },
        "Brick":                  { count: 0, unlocked: testMode },
        "Iron Plate":             { count: 0, unlocked: testMode },
        "Copper Plate":           { count: 0, unlocked: testMode },
        "Steel":                  { count: 0, unlocked: testMode },
        "Plastic":                { count: 0, unlocked: testMode },
        "Wire":                   { count: 0, unlocked: testMode },
        "Gear":                   { count: 0, unlocked: testMode },
        "Iron Stick":             { count: 0, unlocked: testMode },
        "Electronic Circuit":     { count: 0, unlocked: testMode },
        "Advanced Circuit":       { count: 0, unlocked: testMode },
        "Red Science":            { count: 0, unlocked: testMode },
        // Belt Lanes
        "Belt Lane":         { count: 0, unlocked: testMode, idleCount: 0 },
        "Fast Belt Lane":    { count: 0, unlocked: testMode, idleCount: 0 },
        "Express Belt Lane": { count: 0, unlocked: testMode, idleCount: 0 },
    },

    reducers: {
        incrementIngredientCount: (state, action) => {
            const { itemName, amount = 1 } = action.payload;
            state[itemName].count += amount;
        },
        decrementIngredientCount: (state, action) => {
            const { itemName, amount = 1 } = action.payload;
            state[itemName].count = Math.max(0, state[itemName].count - amount);
        },
        decrementIngredientIdleCount: (state, action) => {
            const { itemName, amount = 1 } = action.payload;
            state[itemName].idleCount = Math.max(0, state[itemName].idleCount - amount);
        },
        incrementIngredientIdleCount: (state, action) => {
            const { itemName, amount = 1 } = action.payload;
            state[itemName].idleCount += amount;
        },
        unlock: (state, action) => {
            const { itemName } = action.payload;
            state[itemName].unlocked = true;
        }
    }
});

export const {
    incrementIngredientCount,
    decrementIngredientCount,
    decrementIngredientIdleCount,
    incrementIngredientIdleCount,
    unlock
} = ingredientsSlice.actions;

export default ingredientsSlice.reducer;