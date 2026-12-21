import React, { useEffect, useRef, useState } from 'react';
import { Bell, Bookmark, Clapperboard, Layers, Search } from 'lucide-react';
import { ModalSheet, type NotificationSupportState } from '@hp/shared';
import { SITE } from '../config/site';

export const WELCOME_DISMISSED_KEY = 'horse_pocket_welcome_dismissed_v1';

export function readWelcomeDismissed(): boolean {
  try {
    return localStorage.getItem(WELCOME_DISMISSED_KEY) === 'true';
  } catch {
    return false;
  }
}

function writeWelcomeDismissed(dismissed: boolean) {
  try {
    if (dismissed) {
      localStorage.setItem(WELCOME_DISMISSED_KEY, 'true');
    } else {
      localStorage.removeItem(WELCOME_DISMISSED_KEY);
    }
  } catch {
    // Fail open: if storage is blocked, the card will show again next visit.
  }
}

interface WelcomeModalProps {
  open: boolean;
  permissionState: NotificationSupportState;
  onClose: () => void;
  onRequestNotifications: () => void;
  restoreFocusRef?: React.RefObject<HTMLButtonElement | null>;
}

/** Welcome card on the shared ModalSheet, which brings the focus trap, scroll lock and Back handling (#404). */
export const WelcomeModal: React.FC<WelcomeModalProps> = ({
  open,
  permissionState,
  onClose,
  onRequestNotifications,
  restoreFocusRef,
}) => {
  const [dontShowAgain, setDontShowAgain] = useState(true);
  const dontShowAgainRef = useRef(dontShowAgain);

  useEffect(() => {
    dontShowAgainRef.current = dontShowAgain;
  }, [dontShowAgain]);

  useEffect(() => {
    if (open) {
      setDontShowAgain(true);
      dontShowAgainRef.current = true;
    }
  }, [open]);

  // Escape, a backdrop tap, Back, and Get started all close the card the same way.
  const handleClose = () => {
    writeWelcomeDismissed(dontShowAgainRef.current);
    onClose();
  };

  const notificationsEnabled = permissionState === 'granted';

  return (
    <ModalSheet
      open={open}
      onClose={handleClose}
      kicker="Welcome to"
      title={SITE.name}
      intro="A few things you can do here, all from one place:"
      className="welcome-sheet"
      showDismissButton={false}
      restoreFocusRef={restoreFocusRef}
    >
        <ul className="welcome-features">
          <li>
            <span className="welcome-icon" aria-hidden="true">
              <Clapperboard size={16} />
            </span>
            <div>
              <strong>Upcoming</strong>
              <p>Browse new releases, then filter or sort by platform and date.</p>
            </div>
          </li>
          <li>
            <span className="welcome-icon" aria-hidden="true">
              <Search size={16} />
            </span>
            <div>
              <strong>Discover</strong>
              <p>See what’s popular on your services, or search any title to find where it streams in the US.</p>
            </div>
          </li>
          <li>
            <span className="welcome-icon" aria-hidden="true">
              <Bookmark size={16} />
            </span>
            <div>
              <strong>Watchlist</strong>
              <p>Save movies and shows you want to watch and mark them watched as you go.</p>
            </div>
          </li>
          <li>
            <span className="welcome-icon" aria-hidden="true">
              <Layers size={16} />
            </span>
            <div>
              <strong>Platforms</strong>
              <p>Check the services you have, see what’s popular on each, and visit their sites.</p>
            </div>
          </li>
        </ul>

        <label className="welcome-checkbox">
          <input
            type="checkbox"
            checked={dontShowAgain}
            onChange={(event) => setDontShowAgain(event.target.checked)}
          />
          Don’t show this again
        </label>
        <p className="welcome-hint">
          {dontShowAgain
            ? `Checked: this card won’t appear the next time you open ${SITE.name}. You can still open Help from the menu.`
            : 'Unchecked: this card will appear again on your next visit.'}
        </p>

        <div className="hp-form-actions welcome-actions">
          <button type="button" className="primary-btn" onClick={handleClose}>
            Get started
          </button>
          {!notificationsEnabled && permissionState !== 'unsupported' && (
            <button type="button" className="secondary-btn" onClick={onRequestNotifications}>
              <Bell size={15} /> Enable notifications
            </button>
          )}
          {notificationsEnabled && (
            <span className="welcome-enabled">Notifications are on</span>
          )}
        </div>
    </ModalSheet>
  );
};
