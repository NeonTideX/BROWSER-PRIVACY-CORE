// SPDX-License-Identifier: GPL-3.0-or-later
import { stable } from '../profiles.ts';
import { installPrivacyCore } from '../runtime.ts';

declare const __BPC_VERSION__: string;
installPrivacyCore(window, stable, __BPC_VERSION__);
