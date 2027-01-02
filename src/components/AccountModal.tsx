import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Text } from '@/components/ui/text';
import { GoogleAccountCard } from './GoogleAccountCard';

export function AccountModal({
  visible,
  onClose,
}: {
  visible: boolean;
  onClose: () => void;
}) {
  return (
    <Dialog open={visible} onOpenChange={(open) => !open && onClose()}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Account</DialogTitle>
        </DialogHeader>
        <GoogleAccountCard compact onSignedIn={onClose} />
        <Button variant="outline" onPress={onClose}>
          <Text>Close</Text>
        </Button>
      </DialogContent>
    </Dialog>
  );
}

export default AccountModal;
