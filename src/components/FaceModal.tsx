import { useState, useEffect } from 'react';
import { Face, FaceFormData } from '@/types/face';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { AdvancedCalendar } from '@/components/ui/advanced-calendar';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { CalendarIcon, User, Save, X } from 'lucide-react';
import { useTheme } from '@/components/ThemeProvider';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import { Badge } from '@/components/ui/badge';

interface FaceModalProps {
  face: Face | null;
  isOpen: boolean;
  onClose: () => void;
  onSave: (faceId: string, data: FaceFormData) => void;
  onDelete?: (faceId: string) => void;
}

export function FaceModal({ face, isOpen, onClose, onSave, onDelete }: FaceModalProps) {
  const { theme } = useTheme();
  const today = new Date().toISOString().slice(0, 10);

  const [formData, setFormData] = useState<FaceFormData>({
    fullName: '',
    birthdate: '',
    gender: '',
    documentType: '',
    documentNumber: '',
    email: '',
    registrationDate: today,
    notes: '',
  });

  const [formErrors, setFormErrors] = useState<{ [key: string]: string }>({});
  const [birthPopoverOpen, setBirthPopoverOpen] = useState(false);
  const [regPopoverOpen, setRegPopoverOpen] = useState(false);
  const [isDeleting, setIsDeleting] = useState(false);

  useEffect(() => {
    if (isOpen && face?.isKnown) {
      fetch(`http://localhost:3000/customer/by-faceid/${face.id}`)
        .then(res => res.json())
        .then(customer => {
          setFormData({
            fullName: customer.fullName || '',
            birthdate: customer.birthdate || '',
            gender: customer.gender || '',
            documentType: customer.documentType || '',
            documentNumber: customer.documentNumber || '',
            email: customer.email || '',
            registrationDate: customer.registrationDate || today,
            notes: customer.notes || '',
          });
        })
        .catch(err => console.error('Error fetching customer data:', err));
    } else if (!isOpen) {
      resetForm();
    }
  }, [face, isOpen]);

  const resetForm = () => {
    setFormData({
      fullName: '',
      birthdate: '',
      gender: '',
      documentType: '',
      documentNumber: '',
      email: '',
      registrationDate: today,
      notes: '',
    });
    setFormErrors({});
  };

  const handleSave = async () => {
    const errors: { [key: string]: string } = {};
    if (!formData.fullName.trim()) errors.fullName = 'Full Name is required.';
    if (!formData.birthdate) errors.birthdate = 'Birthdate is required.';
    if (!formData.gender) errors.gender = 'Gender is required.';
    if (!formData.documentType) errors.documentType = 'Document Type is required.';
    if (!formData.documentNumber.trim()) errors.documentNumber = 'Document Number is required.';

    setFormErrors(errors);
    if (Object.keys(errors).length > 0) return;

    if (face) {
      try {
        const res = await fetch('http://localhost:3000/customer', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ faceId: face.id, formData }),
        });
        if (!res.ok) throw new Error('Save failed');
        onSave(face.id, formData);
        onClose();
      } catch (err) {
        alert('Error saving: ' + (err as Error).message);
      }
    }
  };

  const handleDelete = async () => {
    if (!face) return;
    setIsDeleting(true);
    try {
      const res = await fetch(`http://localhost:3000/customer/by-faceid/${face.id}`, {
        method: 'DELETE',
      });
      if (!res.ok) throw new Error('Delete failed');
      onDelete?.(face.id);
      onClose();
    } catch (err) {
      alert('Error deleting: ' + (err as Error).message);
    } finally {
      setIsDeleting(false);
    }
  };

  if (!face) return null;

  return (
    <Dialog open={isOpen} onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="w-full max-w-3xl !aspect-[2/1] flex flex-col justify-center items-center p-8">
        <DialogHeader>
          <DialogTitle className="flex items-center space-x-2">
            <User className="w-5 h-5" />
            <span>Person Information</span>
          </DialogTitle>
        </DialogHeader>
        <div className="w-full max-w-3xl space-y-6">
          {/* Person Preview */}
          <div className="flex items-center space-x-4">
            <Avatar className="w-20 h-20">
              <AvatarImage src={face.image} alt={face.name} />
              <AvatarFallback><User className="w-10 h-10" /></AvatarFallback>
            </Avatar>
            <div className="space-y-2">
              <Badge variant={face.isKnown ? 'default' : 'secondary'}>
                Confidence: {Math.round(face.confidence * 100)}%
              </Badge>
              <p className="text-sm text-muted-foreground">
                Detected: {face.lastSeen.toLocaleString()}
              </p>
            </div>
          </div>
          {/* Form Fields */}
          <div className="space-y-4">
            <div>
              <Label htmlFor="fullName">Full Name</Label>
              <Input
                id="fullName"
                name="fullName"
                value={formData.fullName}
                onChange={(e) => setFormData({ ...formData, fullName: e.target.value })}
                placeholder="Enter full name..."
                required
                autoComplete="name"
                className="h-10"
              />
              {formErrors.fullName && <p className="text-red-500 text-xs mt-1">{formErrors.fullName}</p>}
            </div>
            <div className="grid grid-cols-2 gap-4">
              <div>
                <Label htmlFor="birthdate">Birthdate</Label>
                <div className="flex items-center gap-2">
                  <input
                    type="text"
                    className="w-80 h-10 border rounded px-2 bg-white text-black dark:bg-card dark:text-white text-sm align-middle"
                    value={formData.birthdate ? new Date(formData.birthdate).toLocaleDateString() : ''}
                    readOnly
                    aria-label="Selected birthdate"
                    placeholder='Select Birthdate'
                  />
                  <Popover open={birthPopoverOpen} onOpenChange={setBirthPopoverOpen}>
                    <PopoverTrigger asChild>
                      <Button
                        type="button"
                        variant="outline"
                        size="icon"
                        className={`ml-1 !w-10 !h-10 !min-w-[40px] !min-h-[40px] !p-0 flex items-center justify-center border border-border bg-background dark:bg-card`}
                        aria-label="Open calendar for birthdate"
                        title="Open calendar for birthdate"
                      >
                        <CalendarIcon
                          width={24}
                          height={24}
                          strokeWidth={2}
                          color={theme === 'dark' ? '#fff' : '#222'}
                          aria-hidden="true"
                        />
                      </Button>
                    </PopoverTrigger>
                    <PopoverContent align="start" className="p-0">
                      <AdvancedCalendar
                        value={formData.birthdate ? new Date(formData.birthdate) : undefined}
                        onChange={date => {
                          if (date) {
                            // Always compare only the date part (midnight)
                            const picked = new Date(date.getFullYear(), date.getMonth(), date.getDate());
                            const todayOnly = new Date();
                            todayOnly.setHours(0,0,0,0);
                            function formatDateYYYYMMDD(d: Date) {
                              return d.toISOString().slice(0, 10);
                            }
                            if (picked > todayOnly) {
                              setFormErrors(errors => ({ ...errors, birthdate: 'Enter a valid date.' }));
                            } else {
                              setFormData({ ...formData, birthdate: formatDateYYYYMMDD(picked) });
                              setFormErrors(errors => ({ ...errors, birthdate: '' }));
                              setBirthPopoverOpen(false);
                            }
                          }
                        }}
                      />
                    </PopoverContent>
                  </Popover>
                </div>
                {formErrors.birthdate && <p className="text-red-500 text-xs mt-1">{formErrors.birthdate}</p>}
              </div>
              <div>
                <Label htmlFor="gender">Gender</Label>
                <select
                  id="gender"
                  name="gender"
                  className="w-full h-10 border rounded px-2 bg-white text-black dark:bg-card dark:text-white"
                  value={formData.gender}
                  onChange={e => setFormData({ ...formData, gender: e.target.value as any })}
                  required
                  aria-label="Gender"
                  autoComplete="sex"
                >
                  <option value="">Select Gender</option>
                  <option value="Male">Male</option>
                  <option value="Female">Female</option>
                  <option value="Different">Different</option>
                </select>
                {formErrors.gender && <p className="text-red-500 text-xs mt-1">{formErrors.gender}</p>}
              </div>
            </div>
            <div className="grid grid-cols-2 gap-4">
              <div>
                <Label htmlFor="documentType">Document Type</Label>
                <select
                  id="documentType"
                  name="documentType"
                  className="w-full h-10 border rounded px-2 bg-white text-black dark:bg-card dark:text-white"
                  value={formData.documentType}
                  onChange={e => setFormData({ ...formData, documentType: e.target.value as any })}
                  required
                  aria-label="Document Type"
                  autoComplete="off"
                >
                  <option value="">Select Document Type</option>
                  <option value="Citizen ID">Citizen ID</option>
                  <option value="Identity card">Identity card</option>
                  <option value="Passport">Passport</option>
                </select>
                {formErrors.documentType && <p className="text-red-500 text-xs mt-1">{formErrors.documentType}</p>}
              </div>
              <div>
                <Label htmlFor="documentNumber">Document Number</Label>
                <Input
                  id="documentNumber"
                  name="documentNumber"
                  value={formData.documentNumber}
                  onChange={e => setFormData({ ...formData, documentNumber: e.target.value })}
                  placeholder="Enter document number..."
                  required
                  autoComplete="off"
                  className="h-10"
                />
                {formErrors.documentNumber && <p className="text-red-500 text-xs mt-1">{formErrors.documentNumber}</p>}
              </div>
            </div>
            <div className="grid grid-cols-2 gap-4">
              <div>
                <Label htmlFor="email">Email</Label>
                <Input
                  id="email"
                  name="email"
                  type="email"
                  value={formData.email}
                  onChange={e => setFormData({ ...formData, email: e.target.value })}
                  placeholder="Enter email address..."
                  required
                  autoComplete="email"
                  className="h-10"
                />
              </div>
              <div>
                <Label htmlFor="registrationDate">Registration Date</Label>
                <div className="flex items-center gap-2">
                  <input
                    type="text"
                    className="w-80 h-10 border rounded px-2 bg-white text-black dark:bg-card dark:text-white text-sm align-middle"
                    value={formData.registrationDate ? new Date(formData.registrationDate).toLocaleDateString() : ''}
                    readOnly
                    aria-label="Selected registration date"
                  />
                  <Popover open={regPopoverOpen} onOpenChange={setRegPopoverOpen}>
                    <PopoverTrigger asChild>
                      <Button
                        type="button"
                        variant="outline"
                        size="icon"
                        className={`ml-1 !w-10 !h-10 !min-w-[40px] !min-h-[40px] !p-0 flex items-center justify-center border border-border bg-background dark:bg-card`}
                        aria-label="Open calendar for registration date"
                        title="Open calendar for registration date"
                      >
                        <CalendarIcon
                          width={24}
                          height={24}
                          strokeWidth={2}
                          color={theme === 'dark' ? '#fff' : '#222'}
                          aria-hidden="true"
                        />
                      </Button>
                    </PopoverTrigger>
                    <PopoverContent align="start" className="p-0">
                      <AdvancedCalendar
                        value={formData.registrationDate ? new Date(formData.registrationDate) : undefined}
                        onChange={date => {
                          if (date) {
                            // Always compare only the date part (midnight)
                            const picked = new Date(date.getFullYear(), date.getMonth(), date.getDate());
                            const todayOnly = new Date();
                            todayOnly.setHours(0,0,0,0);
                            function formatDateYYYYMMDD(d: Date) {
                              return d.toISOString().slice(0, 10);
                            }
                            if (picked > todayOnly) {
                              setFormErrors(errors => ({ ...errors, registrationDate: 'Enter a valid date.' }));
                            } else {
                              setFormData({ ...formData, registrationDate: formatDateYYYYMMDD(picked) });
                              setFormErrors(errors => ({ ...errors, registrationDate: '' }));
                              setRegPopoverOpen(false);
                            }
                          }
                        }}
                      />
                    </PopoverContent>
                  </Popover>
                </div>
              </div>
            </div>
            <div>
              <Label htmlFor="notes">Notes</Label>
              <Textarea
                id="notes"
                name="notes"
                value={formData.notes}
                onChange={(e) => setFormData({ ...formData, notes: e.target.value })}
                placeholder="Add any additional notes..."
                rows={3}
                aria-label="Notes"
                autoComplete="off"
              />
            </div>
          </div>
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={onClose} className="h-10">
            <X className="w-4 h-4 mr-2" /> Cancel
          </Button>
          {onDelete && face.isKnown && (
            <Button variant="destructive" onClick={handleDelete} disabled={isDeleting} className="h-10">
              Delete
            </Button>
          )}
          <Button onClick={handleSave} className="h-10">
            <Save className="w-4 h-4 mr-2" /> Save Changes
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
