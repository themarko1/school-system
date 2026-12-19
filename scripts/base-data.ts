/** Excel School is a high school: Grades 9–12 only. */
export const GRADES: [code: string, name: string, nameAm: string, stage: string][] =
  [9, 10, 11, 12].map(g => [`G${g}`, `Grade ${g}`, `${g}ኛ ክፍል`, g <= 10 ? 'General Secondary' : 'Preparatory']);
export const SUBJECTS: [code: string, name: string, nameAm: string][] = [
  ['AMH', 'Amharic', 'አማርኛ'], ['ENG', 'English', 'እንግሊዝኛ'], ['AOR', 'Afaan Oromoo', 'አፋን ኦሮሞ'], ['MAT', 'Mathematics', 'ሂሳብ'],
  ['ENV', 'Environmental Science', 'አካባቢ ሳይንስ'], ['GSC', 'General Science', 'አጠቃላይ ሳይንስ'], ['SOC', 'Social Studies', 'ማኅበራዊ ሳይንስ'],
  ['MOR', 'Moral Education', 'ግብረ ገብ'], ['CIT', 'Citizenship Education', 'የዜግነት ትምህርት'], ['PVA', 'Performing & Visual Arts', 'ሥነ ጥበባት'],
  ['HPE', 'Health & Physical Education', 'ጤናና የሰውነት ማጎልመሻ'], ['CTE', 'Career & Technical Education', 'የሙያና ቴክኒክ ትምህርት'], ['ICT', 'Information Technology', 'ኢንፎርሜሽን ቴክኖሎጂ'],
  ['PHY', 'Physics', 'ፊዚክስ'], ['CHE', 'Chemistry', 'ኬሚስትሪ'], ['BIO', 'Biology', 'ባዮሎጂ'], ['GEO', 'Geography', 'ጂኦግራፊ'], ['HIS', 'History', 'ታሪክ'],
  ['ECO', 'Economics', 'ኢኮኖሚክስ'], ['AGR', 'Agriculture', 'ግብርና'], ['ART', 'Art & Music', 'ሥዕልና ሙዚቃ'],
];
const S910 = ['ENG', 'AMH', 'MAT', 'PHY', 'CHE', 'BIO', 'GEO', 'HIS', 'CIT', 'ICT', 'HPE'];
const NAT = ['PHY', 'CHE', 'BIO', 'AGR'], SOCS = ['GEO', 'HIS', 'ECO'], COMMON = ['ENG', 'MAT', 'ICT', 'HPE'];
export function curriculum(code: string): [subject: string, stream: string][] {
  const g = Number(code.slice(1));
  if (g <= 10) return S910.map(s => [s, '']);
  return [...COMMON.map(s => [s, ''] as [string, string]), ...NAT.map(s => [s, 'Natural'] as [string, string]), ...SOCS.map(s => [s, 'Social'] as [string, string])];
}
export const COMPONENTS: [label: string, max: number][] = [['Test 1', 5], ['Test 2', 5], ['Test 3', 5], ['Test 4', 5], ['Assignment / project', 10], ['Mid-term exam', 20], ['Final exam', 50]];
