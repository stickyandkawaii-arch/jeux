import React from 'react';
import { AdventureVirtualItem } from '../../types';
import { AdventureInventoryModal } from '../AdventureInventoryModal';

interface AdventureSatchelModalProps {
  adventureTitle: string;
  items: AdventureVirtualItem[];
  initialSelectedItemId?: string | null;
  onClose: () => void;
}

export const AdventureSatchelModal: React.FC<AdventureSatchelModalProps> = ({
  adventureTitle,
  items,
  initialSelectedItemId = null,
  onClose,
}) => {
  return (
    <AdventureInventoryModal
      adventureTitle={adventureTitle}
      items={items}
      initialSelectedItemId={initialSelectedItemId}
      onClose={onClose}
    />
  );
};
