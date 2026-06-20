type Final = 'getMany' | 'getOne' | 'getRawOne' | 'getRawMany' | 'getManyAndCount' | 'getCount';

const CHAIN_METHODS = [
  'select', 'addSelect', 'where', 'andWhere', 'orWhere',
  'orderBy', 'addOrderBy', 'limit', 'offset', 'skip', 'take',
  'innerJoin', 'leftJoin', 'setParameter',
];

export function mockQueryBuilder(finalMethod: Final, result: unknown) {
  const qb: Record<string, jest.Mock> = {};
  for (const m of CHAIN_METHODS) qb[m] = jest.fn().mockReturnValue(qb);
  qb[finalMethod] = jest.fn().mockResolvedValue(result);
  return qb;
}
