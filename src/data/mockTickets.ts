import type { LegacyTicket } from '../types/ticket'

export const mockTickets: LegacyTicket[] = [
  {
    id: 'TCK-2401',
    requesterName: 'Анна Смирнова',
    department: 'Учебный отдел',
    title: 'Нет доступа к расписанию занятий',
    category: 'access',
    priority: 'high',
    status: 'open',
    description:
      'После обновления профиля сотрудника пропал доступ к модулю расписания и журналу посещаемости.',
    createdAt: '2026-06-28T09:20:00.000Z',
    updatedAt: '2026-06-28T09:20:00.000Z',
    notes: [
      {
        id: 'N-1',
        author: 'Служба поддержки',
        text: 'Проверяем роли пользователя в системе идентификации.',
        createdAt: '2026-06-28T10:05:00.000Z',
      },
    ],
  },
  {
    id: 'TCK-2402',
    requesterName: 'Илья Морозов',
    department: 'Бухгалтерия',
    title: 'Ошибка выгрузки отчёта по закупкам',
    category: 'software',
    priority: 'medium',
    status: 'in-progress',
    description:
      'При экспорте отчёта в XLSX система показывает ошибку валидации, хотя фильтры заполнены корректно.',
    createdAt: '2026-06-27T13:45:00.000Z',
    updatedAt: '2026-06-29T08:10:00.000Z',
    notes: [
      {
        id: 'N-2',
        author: 'Аналитик',
        text: 'Проблема воспроизводится только для периода больше трёх месяцев.',
        createdAt: '2026-06-29T08:10:00.000Z',
      },
    ],
  },
  {
    id: 'TCK-2403',
    requesterName: 'Мария Волкова',
    department: 'Приёмная комиссия',
    title: 'Нужна доработка формы заявления',
    category: 'system-development',
    priority: 'high',
    status: 'in-progress',
    description:
      'Необходимо добавить поле для выбора целевой квоты и передавать его в карточку абитуриента.',
    createdAt: '2026-06-25T07:30:00.000Z',
    updatedAt: '2026-06-30T11:25:00.000Z',
    notes: [],
  },
  {
    id: 'TCK-2404',
    requesterName: 'Денис Кузнецов',
    department: 'Кафедра информатики',
    title: 'Не печатает сетевой принтер',
    category: 'hardware',
    priority: 'low',
    status: 'resolved',
    description:
      'Принтер в аудитории 314 был недоступен из локальной сети, печать зависала в очереди.',
    createdAt: '2026-06-22T15:10:00.000Z',
    updatedAt: '2026-06-23T12:40:00.000Z',
    notes: [
      {
        id: 'N-3',
        author: 'Инженер',
        text: 'Перенастроен IP-адрес и очищена очередь печати.',
        createdAt: '2026-06-23T12:40:00.000Z',
      },
    ],
  },
  {
    id: 'TCK-2405',
    requesterName: 'Ольга Андреева',
    department: 'Отдел кадров',
    title: 'Создать доступ новому сотруднику',
    category: 'access',
    priority: 'medium',
    status: 'open',
    description:
      'Нужны учётная запись, корпоративная почта и права в системе заявок для нового специалиста.',
    createdAt: '2026-06-30T06:50:00.000Z',
    updatedAt: '2026-06-30T06:50:00.000Z',
    notes: [],
  },
  {
    id: 'TCK-2406',
    requesterName: 'Павел Соколов',
    department: 'Деканат',
    title: 'Медленно открывается личный кабинет',
    category: 'network',
    priority: 'medium',
    status: 'resolved',
    description:
      'Страницы личного кабинета загружались дольше обычного во время массовой регистрации студентов.',
    createdAt: '2026-06-20T10:15:00.000Z',
    updatedAt: '2026-06-21T09:35:00.000Z',
    notes: [],
  },
]
