---
title: "Who Took My Name? Shadowing, Hiding and Obscuring in Java"
description: "Three different things can take a name in Java: shadowing, hiding and obscuring. Learn to tell them apart with JLS SE 27 and tested javac output."
pubDate: 2026-12-25
tags: ["java", "jls", "scope", "name-resolution"]
draft: false
---

You write a constructor. You pass in `5`. You ask for the value back, and Java answers `0`.

No error. No warning. The compiler reads your code, says nothing, and lets you walk straight into the bug. Here is the code:

```java
public class Counter {
    private int count;

    Counter(int count) {
        count = count;
    }

    int get() {
        return count;
    }

    public static void main(String[] args) {
        Counter c = new Counter(5);
        System.out.println("Expected 5, got " + c.get());
    }
}
```

I compiled and ran it on my phone, in Ubuntu running inside Termux:

```
$ javac Counter.java
$ java Counter
Expected 5, got 0
```

Where did the `5` go?

Two things inside that constructor are called `count`. The **field** `private int count` is a variable declared in the class itself, and it belongs to the object. The **parameter** `int count` is a variable that receives a value when the constructor is called. Inside the constructor, the simple name `count` means the parameter. So `count = count;` copies the parameter into itself, and the field is never written to. It stays at `0`, the default value of an `int` field.

The field did not vanish. It is still there, still in scope. Its name was simply taken, for the length of that constructor, and nobody told you.

Someone took that name. The question is who.

## The line-up

Three suspects can take a name in Java, and they leave almost identical fingerprints. Developers use their names as if they were synonyms. They are not. The Java Language Specification (JLS), the document that defines how Java must behave, gives each one its own definition. This article uses **JLS SE 27**, and I compiled and ran every listing with **javac 21**.

- **Shadowing:** a nearer declaration covers a farther one of the same kind.
- **Hiding:** a subclass declares a member with the same name as one it would otherwise have inherited, so the parent's member is not passed down.
- **Obscuring:** one simple name could mean a variable, a type or a package, and the compiler picks one by rank.

By the end you will be able to tell them apart with three questions, and we will walk back into `Counter` for the verdict. First, three words we need:

- A **declaration** is the line that introduces a name. `int count;` declares a variable. `class Box {}` declares a type.
- **Scope** is the stretch of code where a name can be used.
- A **simple name** has no dots, like `count`. A **qualified name** has dots, like `Test.count` or `java.util.List`.

## Suspect one: shadowing

The JLS opens the topic in [§6.4.1](https://docs.oracle.com/javase/specs/jls/se27/html/jls-6.html#jls-6.4.1). A declaration can be shadowed in part of its scope by another declaration of the same name, and from then on a simple name can no longer refer to the first one.

In plain words: a nearer declaration covers a farther one. The covered declaration is not deleted. It is still in scope, but its simple name now points at the nearer one.

The JLS pairs the two declarations by kind:

- A type covers types.
- A field or a parameter covers variables.
- A local variable covers fields and other variables.
- A method covers methods.

Notice what is missing from that list: a family tree. Shadowing is about territories inside territories. No parent, no child, no inheritance.

If both declarations sit in the same block, Java refuses outright with `variable n is already defined`. That rule, and the one place where it bends, are the subject of [Part 1](https://favourdevlabs.dev/treatises/java-shadowing-part-1/). The place where it bends is a class boundary. Here it is:

```java
class Shield {
    void outer() {
        int n = 1;
        Runnable r = new Runnable() {
            public void run() {
                int n = 2;
                System.out.println(n);
            }
        };
        r.run();
        System.out.println(n);
    }

    public static void main(String[] args) {
        new Shield().outer();
    }
}
```

```
$ javac Shield.java
$ java Shield
2
1
```

Read it from `main`. It calls `outer()`. Inside `outer()`, `n` is `1`. Then comes an **anonymous class**, a class with no name that is created on the spot. Its method `run()` declares its own `n`, set to `2`. Inside `run()`, the simple name `n` means `2`. Once the anonymous class ends, `n` means `1` again.

Why does javac accept this? Between local variables, the JLS allows the covering only when the old variable is declared outside the innermost class of the new one. The anonymous class is that boundary. Part 1 calls it a shield. The outer `n` is still in scope on both sides of the shield. Inside `run()`, its simple name is simply taken.

Keep this suspect in your pocket. We will need it soon. If you want shadowing taken apart in depth, with blocks, lambdas, pattern variables and imports, that is [Part 2: Same Name, Different Scope](https://favourdevlabs.dev/treatises/java-shadowing-part-2/).

## Suspect two: hiding

Shadowing never needed a family tree. Hiding is nothing but a family tree.

The JLS says it itself in [§6.4.1](https://docs.oracle.com/javase/specs/jls/se27/html/jls-6.html#jls-6.4.1): hiding applies only to members that would otherwise be inherited, but are not, because of a declaration in a subclass. Four words first:

- A **member** of a class is something declared directly in its body: a field, a method, or a member class or interface. A local variable or a parameter is not a member.
- A **superclass** is the parent class. The class that extends it is the **subclass**.
- To **inherit** is to receive the parent's members automatically, without writing them again.
- **Accessible** means the code is allowed to see the member. A `private` member of another class is not accessible.

Normally a subclass inherits the non-private, accessible members of its parent. Now let the subclass declare a member with the same name. The parent's member is not passed down. The child's own declaration takes that place from the start. That is hiding.

Three kinds of member can be hidden:

- **Fields**, instance or static ([§8.3](https://docs.oracle.com/javase/specs/jls/se27/html/jls-8.html#jls-8.3))
- **Static methods** ([§8.4.8.2](https://docs.oracle.com/javase/specs/jls/se27/html/jls-8.html#jls-8.4.8.2))
- **Member classes and interfaces** ([§8.5](https://docs.oracle.com/javase/specs/jls/se27/html/jls-8.html#jls-8.5))

Interfaces follow the same rule for their fields and member types ([§9.3](https://docs.oracle.com/javase/specs/jls/se27/html/jls-9.html#jls-9.3) and [§9.5](https://docs.oracle.com/javase/specs/jls/se27/html/jls-9.html#jls-9.5)). Start with fields:

```java
class Parent {
    String name = "parent";
}

class Child extends Parent {
    String name = "child";

    void show() {
        System.out.println(name);
        System.out.println(super.name);
        System.out.println(((Parent) this).name);
    }

    public static void main(String[] args) {
        Child c = new Child();
        Parent p = c;
        System.out.println(c.name);
        System.out.println(p.name);
        c.show();
    }
}
```

```
$ javac Child.java
$ java Child
child
parent
child
parent
parent
```

Reading starts at `main`. It makes **one** `Child` object and gives it two labels: `c`, declared as a `Child`, and `p`, declared as a `Parent`. Then it prints five lines:

| Line | Code | Prints | Why |
|---|---|---|---|
| 1 | `c.name` | `child` | `c` is declared as `Child`, so it sees the child's field |
| 2 | `p.name` | `parent` | same object, but `p` is declared as `Parent` |
| 3 | `name` inside `show()` | `child` | code inside `Child` sees its own field first |
| 4 | `super.name` | `parent` | `super` reaches the parent's part of the object |
| 5 | `((Parent) this).name` | `parent` | the cast makes the compiler look through `Parent` |

Lines 1 and 2 are the shock. One object, two labels, two different answers. For fields, the declared type of the label decides, and it decides at compile time.

Here is the part that matters most: **hidden does not mean deleted.** The object still holds both fields. The JLS names three ways to reach a hidden member: `super`, a cast to the superclass, or, for static members, a qualified name such as `ClassName.member`.

> **What if the parent's member is private?** Then there is nothing to hide. A private member is not inherited and is not accessible to the child, so the child's same-named member is simply its own. The two names share a spelling by coincidence. Try to reach the parent's with `super.name` and javac stops you: `name has private access in Parent`.

Fields are not the only members that can be hidden. A `static` method can hide another `static` method with the same signature, which means the same name and the same parameter types:

```java
class Animal {
    static String kind() { return "animal"; }
}

class Dog extends Animal {
    static String kind() { return "dog"; }
}

public class StaticHide {
    public static void main(String[] args) {
        Animal a = new Dog();
        System.out.println(a.kind());
        System.out.println(Animal.kind());
        System.out.println(Dog.kind());
    }
}
```

```
$ javac StaticHide.java
$ java StaticHide
animal
animal
dog
```

The first line looks as if the `Dog` object should decide. It does not. A static method belongs to the class, not to any object, so the compiler uses only the declared type of the label, `Animal`. Write the class name, as in the last two lines, and the confusion disappears.

There is one rule that fields do not share. A static field may hide an instance field, and an instance field may hide a static one. But a **static method may not hide an instance method**. That is a compile-time error:

```java
class Parent {
    void greet() { System.out.println("parent"); }
}

class Child extends Parent {
    static void greet() { System.out.println("child"); }
}
```

```
Bad.java:6: error: greet() in Child cannot override greet() in Parent
    static void greet() { System.out.println("child"); }
                ^
  overriding method is static
1 error
```

Notice the vocabulary. javac says "cannot override". The JLS calls the same mistake a static method hiding an instance method. Two words, one error. Keep that in mind when you read compiler messages.

Member types hide the same way. A member class is simply a class declared directly inside another class:

```java
class Parent {
    static class Box {
        String who() { return "parent box"; }
    }
}

class Child extends Parent {
    static class Box {
        String who() { return "child box"; }
    }

    static String inside() {
        return new Box().who();
    }
}

public class TypeHide {
    public static void main(String[] args) {
        System.out.println(new Parent.Box().who());
        System.out.println(new Child.Box().who());
        System.out.println(Child.inside());
    }
}
```

```
$ javac TypeHide.java
$ java TypeHide
parent box
child box
child box
```

The first line proves the parent's `Box` is alive and reachable by its qualified name. The last line is the hiding itself: inside `Child`, the simple name `Box` means the child's own.

## A false accusation: two names, no winner

Not every clash inside a family tree is hiding. Hiding needs a winner, and the winner is the subclass's own declaration. Sometimes a class inherits two members with the same name from two parents, and nobody wins:

```java
interface X {
    class Box { }
}

interface Y {
    class Box { }
}

class Z implements X, Y {
    Box b;
}

public class TypeAmbig {
    public static void main(String[] args) { }
}
```

```
TypeAmbig.java:10: error: reference to Box is ambiguous
    Box b;
    ^
  both class X.Box in X and class Y.Box in Y match
1 error
```

**Ambiguous** means the compiler cannot tell which of two things you mean. Inheriting two `Box` types is perfectly legal, and `Z` holds both. The error appears only on the line that uses the simple name `Box`, because the compiler has two equally good meanings and refuses to pick ([§8.5](https://docs.oracle.com/javase/specs/jls/se27/html/jls-8.html#jls-8.5)). Name the one you mean, as in `X.Box b;`, and the file compiles.

Fields behave the same way. If two interfaces each declare a constant `RED`, a class that implements both cannot print `RED`, even when both constants are `0`. The compiler counts declarations, not values ([§8.3](https://docs.oracle.com/javase/specs/jls/se27/html/jls-8.html#jls-8.3) and [§9.3](https://docs.oracle.com/javase/specs/jls/se27/html/jls-9.html#jls-9.3)). One exception: if the same declaration reaches your class by several paths, it counts only once, and the simple name is fine.

So when a name clash in a family tree stops your build, ask one question. Did a subclass declare the name itself, which is hiding and is silent? Or did two parents send it, which is ambiguity and is loud?

## Suspect three: obscuring

The first two suspects were about one declaration taking a name from another, inside a scope or inside a family. The third works differently. A single simple name can mean three different kinds of thing: a **variable**, a **type** (a class or an interface), or a **package** (a named group of classes, like `java.util`).

When the compiler reads `Math.max(1, 2)`, it must decide what `Math` is. [§6.5.2](https://docs.oracle.com/javase/specs/jls/se27/html/jls-6.html#jls-6.5.2) gives it a ladder:

```
1. a variable with that name is in scope    ->  it is a variable
2. else a type with that name is in scope   ->  it is a type
3. else                                     ->  it is a package
```

Variable first, then type, then package. Whatever loses is **obscured** ([§6.4.2](https://docs.oracle.com/javase/specs/jls/se27/html/jls-6.html#jls-6.4.2)): it is still in scope, nobody shadowed it, yet its simple name can no longer reach it. See it happen:

```java
public class Obscure {
    public static void main(String[] args) {
        int Math = 3;
        System.out.println(Math.max(1, 2));
    }
}
```

```
$ javac Obscure.java
Obscure.java:4: error: int cannot be dereferenced
        System.out.println(Math.max(1, 2));
                               ^
1 error
```

What does "dereferenced" mean? A variable can hold a **reference**, the address of an object living elsewhere in memory. To dereference is to follow that address, and in Java the dot does the following. `Math.max` asks the compiler to follow `Math` to something that has a `max` method. But an `int` is a primitive. It holds the value `3` itself, with no address and no object, so the dot has nothing to follow.

That error message is also your proof. The compiler read `Math` as your `int`, not as the class.

You may be wondering where the class `Math` came from, since we never declared or imported it. The JLS treats every file as if it began with `import java.lang.*;`, and `java.lang` contains `Math`. The class was in scope the whole time.

The way out is the qualified name. Change one line:

```java
System.out.println(java.lang.Math.max(1, 2));
```

```
$ javac Obscure.java
$ java Obscure
2
```

Now raise the stakes. This time the variable is named after a package:

```java
import java.util.List;

public class Obscure2 {
    public static void main(String[] args) {
        int java = 3;
        List<Integer> a = java.util.List.of(1);
        List<Integer> b = List.of(1);
        System.out.println(b);
    }
}
```

```
$ javac Obscure2.java
Obscure2.java:6: error: int cannot be dereferenced
        List<Integer> a = java.util.List.of(1);
                              ^
1 error
```

Line 6 fails and line 7 compiles. To read `java.util.List`, the compiler first decides what `java` means. A variable named `java` is in scope, so the variable wins, and `.util` is then tried on an `int`. The package `java` is obscured.

Line 7 never writes `java` at all. `List` is a type name, no variable called `List` exists, and the import told the compiler which `List` you mean. The obscured name is simply avoided.

Two details about package names will save you confusion. In `java.util.List`:

- `java` is a **simple package name**, a single identifier.
- `java.util` is a **qualified package name**, a package named inside another ([§6.5.3](https://docs.oracle.com/javase/specs/jls/se27/html/jls-6.html#jls-6.5.3)).
- `List` is a type.

Only the first word, the simple name, goes through the ladder. For everything after a dot, the compiler looks inside what the left part turned out to be. So the dots protect the rest of the chain:

```java
public class Obscure4 {
    public static void main(String[] args) {
        int util = 3;
        java.util.List<Integer> a = java.util.List.of(1);
        System.out.println(a);
    }
}
```

```
$ javac Obscure4.java
$ java Obscure4
[1]
```

The variable `util` is in scope, yet nothing breaks, because `util` appears only after a dot.

The JLS lists the cures:

- A variable covers a **package** name: import the type and write its short name. The JLS says this "usually" works, and line 7 of `Obscure2` shows why.
- A variable covers a **type** name: use the fully qualified name, as we did with `java.lang.Math`. The JLS makes one exception, for a local class or interface ([§14.3](https://docs.oracle.com/javase/specs/jls/se27/html/jls-14.html#jls-14.3)).
- The variable is a local variable or a parameter: rename it. No other code can see it, so nothing else breaks.

Be careful with the import cure. It protects a package name, not a type name. An import does not shield a type from a variable with the same name:

```java
import java.util.List;

public class Obscure3 {
    public static void main(String[] args) {
        int List = 3;
        List<Integer> a = java.util.List.of(1);
        System.out.println(a);
        System.out.println(List.of(1));
    }
}
```

```
$ javac Obscure3.java
Obscure3.java:8: error: int cannot be dereferenced
        System.out.println(List.of(1));
                               ^
1 error
```

Line 6 compiles, because in `List<Integer> a` only a type makes sense. Line 8 fails, because a bare `List.of` could be either, and the variable wins the ladder.

One kind of name never joins the ladder: method names. A method name is always followed by `(`, and the JLS says methods cannot obscure other names or be obscured by them ([§6.4.2](https://docs.oracle.com/javase/specs/jls/se27/html/jls-6.html#jls-6.4.2)). A field and a method can share a name without any trouble:

```java
public class Same {
    static int size = 4;

    static int size() {
        return 9;
    }

    public static void main(String[] args) {
        System.out.println(size + " " + size());
    }
}
```

```
$ javac Same.java
$ java Same
4 9
```

(The `+` joins text here because one side is the string `" "`, so `4` and `9` print as `4 9`, not `13`.)

Why do you almost never meet obscuring? Convention. Variables start with a lowercase letter, types with an uppercase letter, packages in lowercase. The compiler does not enforce any of it, which is why `int Math` compiled. The JLS itself says the language does not rely on capital letters to tell a package from a type. When the convention holds, the three kinds almost never collide. When someone breaks it, the error shows up far from the cause.

## The identification card

You now know all three suspects. Cut this table out, memorise it, or copy it onto paper:

| | Shadowing | Hiding | Obscuring |
|---|---|---|---|
| What competes | two declarations of the same kind | a subclass's member and a parent's member it would otherwise inherit | a variable, a type and a package sharing one simple name |
| Who wins | the nearer declaration | the subclass's own declaration | variable, then type, then package |
| Inheritance involved | no | yes | no |
| What survives | still in scope, simple name taken | still in the object, reached with `super`, a cast or a qualified name | still in scope, reached with a qualified name |
| How it shows up | a silent wrong value | a surprising value that depends on the label | usually a compile error far from the cause |
| JLS | [§6.4.1](https://docs.oracle.com/javase/specs/jls/se27/html/jls-6.html#jls-6.4.1) | §8.3, §8.4.8.2, §8.5, §9.3, §9.5 | [§6.4.2](https://docs.oracle.com/javase/specs/jls/se27/html/jls-6.html#jls-6.4.2) and [§6.5.2](https://docs.oracle.com/javase/specs/jls/se27/html/jls-6.html#jls-6.5.2) |

When a name means the wrong thing, ask three questions, in this order:

1. **Is a subclass declaring something its parent also has?** Then it is hiding for a field, a static method or a member type, and overriding for an instance method.
2. **If there is no inheritance, are both declarations the same kind of thing?** Then it is shadowing.
3. **If the kinds differ, a variable against a type against a package?** Then it is obscuring.

> **Draw it yourself:** close the page and draw three small scenes from memory. Scene 1: a box inside a box, with `n` written in both. Scene 2: a parent box and a child box, with `name` in both, and two labels, `p` and `c`, pointing at the child. Scene 3: a ladder with three rungs, variable on top, type in the middle, package at the bottom.

> **Name the suspect:**
> 1. A method has a parameter `int size`, and its class has a field `size`.
> 2. `class B extends A`, and both declare `static int limit`.
> 3. A method declares `int System = 1;` and then calls `System.out.println("hello");`.
> 4. `class C implements X, Y`, both interfaces declare a constant `RED`, and `C` prints `RED`.
>
> Answers: (1) Shadowing: the parameter covers the field, and both are variables. (2) Hiding: `B`'s field takes the place of the one it would have inherited. (3) Obscuring: the variable beats the type `System`, and javac says `int cannot be dereferenced`. (4) None of the three: it is ambiguity, and javac says the reference to `RED` is ambiguous.

## The neighbour everyone confuses

One member kind was missing from the hiding list: the instance method. It is not hidden. It is **overridden** ([§8.4.8.1](https://docs.oracle.com/javase/specs/jls/se27/html/jls-8.html#jls-8.4.8.1)). A subclass method with the same signature replaces the parent's for objects of the subclass:

```java
class Pet {
    String sound() { return "pet"; }
}

class Cat extends Pet {
    String sound() { return "meow"; }
    String viaSuper() { return super.sound(); }
}

public class OverrideDemo {
    public static void main(String[] args) {
        Cat c = new Cat();
        Pet p = c;
        System.out.println(p.sound());
        System.out.println(((Pet) c).sound());
        System.out.println(c.viaSuper());
    }
}
```

```
$ javac OverrideDemo.java
$ java OverrideDemo
meow
meow
pet
```

Compare it with `Child.java`. There, `p.name` printed `parent`, because the label decided. Here, `p.sound()` prints `meow`, even though `p` is declared as a `Pet`, because the object decides, and it decides while the program runs. The cast changes nothing: it is still a `Cat`. Only `super.sound()` reaches the method that was replaced. The JLS states it directly: for an overridden method, a qualified name or a cast does not work.

That is the whole difference between the two neighbours. **Hiding follows the label. Overriding follows the object.**

## Case closed

Back to the crime scene. `Counter` again, with the three questions:

1. **Is there a parent member for it to take the place of?** `Counter` extends only `Object`, which has no field called `count`. No family, so it is not hiding.
2. **Are the two `count`s the same kind of thing?** Yes. A field and a parameter are both variables, so the ladder never ran and it is not obscuring.
3. **What does §6.4.1 say about a parameter?** A field or formal parameter shadows, throughout its own scope, any other variable of the same name that is in scope. The scope of a parameter is the body of its constructor.

The verdict: **shadowing.** The parameter took the field's name, and the field, untouched, kept its default `0`.

The covered field is still reachable. You only need a way in that is not the simple name. The JLS shows it with `this`, which means "the object I am running on":

```java
    Counter(int count) {
        this.count = count;
    }
```

```
$ javac Counter.java
$ java Counter
Expected 5, got 5
```

`this.count` is a qualified name for the field, so the parameter cannot take it. For a static field the class name does the same job, as in `Test.count`. The JLS itself shows the `this.first = first` pattern in a constructor, and accepts it in that stylized place. It also calls the habit of reusing field names for local variables poor style in general.

Next time a program prints a value you did not put there, do not blame yourself first. Look for the name. Somewhere in your code, someone took it, and now you know the three suspects, the three questions, and where each one leaves its fingerprints.

**Go deeper:** [Part 1](https://favourdevlabs.dev/treatises/java-shadowing-part-1/) covers the four rules that restrict reusing a name within its scope, and how a nested or anonymous class acts as a shield. [Part 2: Same Name, Different Scope](https://favourdevlabs.dev/treatises/java-shadowing-part-2/) covers blocks, lambdas, pattern variables and imports.
