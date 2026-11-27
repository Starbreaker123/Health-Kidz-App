import { format, parseISO, subDays } from 'date-fns';

export const localDate = (date = new Date()) => format(date, 'yyyy-MM-dd');
export const daysBefore = (date: string, days: number) => localDate(subDays(parseISO(date), days));

export const calculateAge = (birthDate: string): number => {
  const today = new Date();
  const birth = parseISO(birthDate);
  let age = today.getFullYear() - birth.getFullYear();
  const monthDiff = today.getMonth() - birth.getMonth();
  
  if (monthDiff < 0 || (monthDiff === 0 && today.getDate() < birth.getDate())) {
    age--;
  }
  
  return age;
};

export const formatDate = (date: Date): string => {
  return date.toLocaleDateString('en-US', {
    year: 'numeric',
    month: 'long',
    day: 'numeric'
  });
};

export const isToday = (date: string): boolean => {
  const today = localDate();
  return date === today;
};
