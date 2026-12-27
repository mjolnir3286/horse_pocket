/** Real Horse Pocket app icons and the Portal coin, bundled from the apps' own files. */
import heads from '../../../portal/public/favicon.svg';
import tails from '../../../portal/public/coin-tails.svg';

const files = import.meta.glob<string>('../../../*/public/favicon.svg', { eager: true, query: '?url', import: 'default' });

export const COIN = { heads, tails };
export const hpIcon = (folder: string): string | undefined => files[`../../../${folder}/public/favicon.svg`];
