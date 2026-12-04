export const accountEmailPattern = /^(?=[^@]{6,30}@)[a-z0-9]+(?:\.[a-z0-9]+)*@(?:[a-z0-9](?:[a-z0-9-]*[a-z0-9])?\.)+[a-z]{2,}$/i;
export const accountNamePattern = /^\p{L}[\p{L}\p{M} ]*$/u;
export const accountPhonePattern = /^\+?[0-9]{8,15}$/;
export const accountTaxPattern = /^[0-9]+$/;
