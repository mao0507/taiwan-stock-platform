import { IsStrongPasswordConstraint } from './is-strong-password.validator';

describe('IsStrongPasswordConstraint', () => {
  const constraint = new IsStrongPasswordConstraint();

  it.each([
    ['Abcdefg1', true],
    ['abcdefg1', false],
    ['ABCDEFG1', false],
    ['Abcdefgh', false],
    ['Ab1', false],
    ['', false],
  ])('validate(%s) -> %s', (password, expected) => {
    expect(constraint.validate(password)).toBe(expected);
  });

  it('非字串輸入回傳 false', () => {
    expect(constraint.validate(undefined as never)).toBe(false);
  });

  it('defaultMessage 回傳中文錯誤訊息', () => {
    expect(constraint.defaultMessage()).toContain('密碼');
  });
});
