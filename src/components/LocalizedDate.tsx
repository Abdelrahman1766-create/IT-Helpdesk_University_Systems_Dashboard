import { useLocale } from '../hooks/useLocale'

export const LocalizedDate = ({ value }: { value: string }) => {
  const { date } = useLocale()
  return <time dateTime={value} dir="auto">{date(value)}</time>
}
