import { AssetType, defineAssets } from '@iwsdk/core';
import { createGrip, createPearlOrb, createTrame } from './nacre.scene-asset.js';

const publicAssetUrl = (filePath: string): string =>
  `${import.meta.env.BASE_URL}${filePath.replace(/^\/+/u, '')}`;

const uikitml = (fileName: string, name: string) => ({
  url: publicAssetUrl(`ui/${fileName}`),
  type: AssetType.UIKitML,
  name,
});

export default defineAssets({
  'pearl-orb': createPearlOrb(),
  grip: createGrip(),
  trame: createTrame(),
  'ui-conversation': uikitml('conversation.uikitml', 'Fil de conversation'),
  'ui-dashboard': uikitml('dashboard.uikitml', 'Tableau de bord'),
  'ui-agent': uikitml('agent.uikitml', 'Agent'),
  'ui-platform': uikitml('platform.uikitml', 'Nouvelle plateforme'),
  'ui-journal': uikitml('journal.uikitml', 'Journal'),
  'ui-dock': uikitml('dock.uikitml', 'Dock orbe'),
  'ui-admin': uikitml('admin.uikitml', 'Admin'),
});
