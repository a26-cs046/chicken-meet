export const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

export const timeNow = () => new Date().toLocaleTimeString('id-ID', { hour12: false });
